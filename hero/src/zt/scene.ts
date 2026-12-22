/** The 3D scene: the wall of screens (one draw call, one more for its reflection), the polished floor and the screen
 *  that comes off the wall. The alpha of every pixel drawn says how sharp it is: 1 in focus .. 0 out of focus; the
 *  lens (post.ts) reads it. */

import * as THREE from "three";
import { ADD_LIGHT } from "./blend.ts";
import { WALL, WIDE_PANEL, WIDE_SMALL, layout, rowTurn, slotPose, type Panel } from "./wall.ts";

const ROUND_BOX = /* glsl */ `
  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }
`;


/** Every picture of the wall in one texture, filled in as the pictures arrive. The sheet lives on the graphics chip only:
 *  a canvas of its size cost more than 100 MB and froze the page while it was sent over. */
export class Atlas {
  readonly count: number;
  /** How many pictures have arrived. */
  arrived = 0;
  /** Called with each picture as it goes into the sheet. */
  onPicture?: (i: number, img: HTMLImageElement) => void;
  private readonly sheet: THREE.WebGLRenderTarget;
  private readonly cols = 8;
  private readonly cw: number;
  private readonly ch: number;
  /** Pictures loaded and unpacked, waiting for their turn. */
  private waiting: { img: HTMLImageElement; i: number }[] = [];
  /** Every picture that has loaded, to fill the sheet again if the device takes the graphics memory away. */
  private readonly loaded: { img: HTMLImageElement; i: number }[] = [];
  /** One picture at its size in the sheet, on its way there (a 9:16 cell, or two side by side for 16:9). */
  private readonly piece: THREE.Texture[];
  private readonly pieceCtx: CanvasRenderingContext2D[];
  /** Where each picture sits in the sheet, in cells; a 16:9 picture takes two cells side by side. */
  private readonly slot: number[] = [];
  /** Which pictures are 16:9: they sit at the top of their cell at their own shape, never cropped to 9:16. */
  private readonly wide: boolean[];
  /** The last picture put in the sheet, whether the sheet's small versions lack anything, and when they were made. */
  private lastIn = -1;
  private stale = false;
  private madeAt = 0;

  constructor(urls: string[], width: number, maxTexture: number, wide: boolean[] = []) {
    this.count = Math.max(1, urls.length);
    this.wide = urls.map((_, i) => !!wide[i]);
    let n = 0;
    for (let i = 0; i < this.count; i++) {
      if (this.wide[i] && n % this.cols === this.cols - 1) n++; // both cells on one line
      this.slot.push(n);
      n += this.wide[i] ? 2 : 1;
    }
    const rows = Math.ceil(n / this.cols);
    let cw = Math.floor(width / this.cols);
    while (Math.round((cw * 16) / 9) * rows > maxTexture) cw = Math.floor(cw * 0.8);
    this.cw = cw;
    this.ch = Math.round((cw * 16) / 9);
    this.sheet = new THREE.WebGLRenderTarget(this.cols * this.cw, rows * this.ch, {
      depthBuffer: false, colorSpace: THREE.SRGBColorSpace, anisotropy: 4,
      generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
    });
    this.sheet.texture.flipY = true; // the pictures come top line first
    this.pieceCtx = [0, -1].map((i) => {
      const cell = document.createElement("canvas");
      cell.width = i < 0 ? this.cw * 2 : this.cw;
      cell.height = i < 0 ? this.hOf(-1) : this.ch;
      return cell.getContext("2d")!;
    });
    this.piece = this.pieceCtx.map((c) => new THREE.Texture(c.canvas));
    urls.forEach((url, i) => {
      const img = new Image();
      img.decoding = "async";
      // unpacked off the main thread first, so drawing it costs next to nothing
      img.onload = () => { (img.decode ? img.decode().catch(() => undefined) : Promise.resolve()).then(() => { this.loaded.push({ img, i }); this.waiting.push({ img, i }); }); };
      img.src = url;
    });
  }

  get texture(): THREE.Texture { return this.sheet.texture; }

  private at(i: number): [number, number] {
    const n = this.slot[i] ?? i;
    return [(n % this.cols) * this.cw, Math.floor(n / this.cols) * this.ch];
  }

  /** The size of picture i's part of the sheet: a 9:16 cell, or two cells wide and 16:9 tall for a wide picture
   *  (i = -1: the wide size). */
  private wOf(i: number) { return i < 0 || this.wide[i] ? this.cw * 2 : this.cw; }
  private hOf(i: number) { return i < 0 || this.wide[i] ? Math.round((this.cw * 2 * 9) / 16) : this.ch; }

  /** Whether picture i is 16:9. */
  isWide(i: number): boolean { return this.wide[((i % this.count) + this.count) % this.count]; }

  /** The cell of picture `i` in texture coordinates: u, v (bottom left), width, height. */
  cell(i: number): [number, number, number, number] {
    const W = this.sheet.width, H = this.sheet.height;
    const k = ((i % this.count) + this.count) % this.count, cw = this.wOf(k), ch = this.hOf(k);
    const [x, y] = this.at(k);
    return [x / W, 1 - (y + ch) / H, cw / W, ch / H];
  }

  /** Makes the empty sheet, before anything moves: until a picture arrives its cell is a dim screen, never a hole. */
  prepare(renderer: THREE.WebGLRenderer) {
    const color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
    renderer.setRenderTarget(this.sheet);
    renderer.setClearColor("#1d171a", 1);
    renderer.clear(true, false, false);
    renderer.setRenderTarget(null);
    renderer.setClearColor(color, alpha);
    this.stale = true;
  }

  /** After the device took the graphics memory away (a phone does, to a page left in the background): a new sheet, and
   *  every picture goes in again. */
  refill(renderer: THREE.WebGLRenderer) {
    this.prepare(renderer);
    this.arrived = 0;
    this.lastIn = -1;
    this.waiting = [...this.loaded];
  }

  /** Puts the pictures that arrived into the sheet, at most `most` of them a frame. The small versions the far rows
   *  are drawn from are made again for the whole sheet, so only a few times while the wall fills in. */
  flush(renderer: THREE.WebGLRenderer, now: number, most: number) {
    const batch = this.waiting.splice(0, most);
    const small = (this.stale || batch.length > 0) && (now - this.madeAt > 450 || this.arrived + batch.length >= this.count);
    batch.forEach(({ img, i }, n) => {
      const k = this.wide[i] ? 1 : 0, w = this.wOf(i), h = this.hOf(i);
      // cover: fill its part of the sheet, crop what spills over (nothing, when the shapes match)
      const s = Math.max(w / img.naturalWidth, h / img.naturalHeight), iw = img.naturalWidth * s, ih = img.naturalHeight * s;
      this.pieceCtx[k].drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
      this.lastIn = i;
      this.stale = true;
      this.arrived++;
      this.send(renderer, i, small && n === batch.length - 1);
      this.onPicture?.(i, img);
    });
    if (small && !batch.length && this.lastIn >= 0) this.send(renderer, this.lastIn, true);
    if (small) this.madeAt = now;
  }

  private send(renderer: THREE.WebGLRenderer, i: number, small: boolean) {
    const [x, y] = this.at(i);
    this.texture.generateMipmaps = small;
    renderer.copyTextureToTexture(this.piece[this.wide[i] ? 1 : 0], this.texture, null, new THREE.Vector2(x, this.sheet.height - y - this.hOf(i)));
    this.texture.generateMipmaps = true;
    if (small) this.stale = false;
  }
}

/** The wall: every panel of every row, one instanced mesh. */
export class Wall {
  readonly mesh: THREE.InstancedMesh;
  /** The wall upside down under the floor, seen in its polish. */
  readonly mirror: THREE.InstancedMesh;
  private readonly cells: THREE.InstancedBufferAttribute;
  private readonly dims: THREE.InstancedBufferAttribute;
  private readonly m = new THREE.Matrix4();
  private readonly picture: Int32Array; // which picture of the atlas each panel shows
  private readonly panels: Panel[];
  private readonly at: Int32Array[];     // row, place -> panel
  private readonly shown: Uint8Array;    // 1 where a panel shows a 16:9 picture
  private readonly scale = new THREE.Vector3();
  readonly uniforms;

  constructor(private readonly atlas: Atlas, fog: THREE.Color) {
    // every row filled with panels: one place for a 9:16 picture, two side by side for a 16:9 one
    this.panels = layout(atlas.count, (k) => atlas.isWide(k));
    const n = this.panels.length;
    this.at = Array.from({ length: WALL.rows }, () => new Int32Array(WALL.cols));
    this.panels.forEach((p, i) => { for (let k = 0; k < p.span; k++) this.at[p.r][p.c + k] = i; });
    const geo = new THREE.PlaneGeometry(WALL.panelW, WALL.panelH);
    this.cells = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.dims = new THREE.InstancedBufferAttribute(new Float32Array(n).fill(1), 1);
    geo.setAttribute("aCell", this.cells);
    geo.setAttribute("aDim", this.dims);
    this.uniforms = {
      uAtlas: { value: atlas.texture },
      uFog: { value: fog },
      uFogRange: { value: new THREE.Vector2(60, 220) },
      uGlow: { value: new THREE.Color("#2f62ff") },
      uAspect: { value: WALL.panelW / WALL.panelH }, // of the unscaled panel; each panel's own comes from its scale
      uTime: { value: 0 },
      uHouse: { value: 1 }, // the house lights: how bright the screens on the wall are
      uSoft: { value: 0 },  // how far out of focus the wall is
      uNear: { value: 0 },  // and the screens that rush past close to the lens
    };
    const material = (mirror: boolean) => new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      defines: mirror ? { MIRROR: 1 } : {},
      side: mirror ? THREE.DoubleSide : THREE.FrontSide,
      vertexShader: /* glsl */ `
        attribute vec4 aCell;
        attribute float aDim;
        uniform float uTime;
        varying vec2 vUv;
        varying vec4 vCell;
        varying float vDim;
        varying float vY;
        varying float vDepth;
        varying float vShape;
        uniform float uAspect;
        void main() {
          vUv = uv; vCell = aCell;
          // the panel's own shape: 9:16, or 16:9 for a wide picture
          vShape = uAspect * length(instanceMatrix[0].xyz) / length(instanceMatrix[1].xyz);
          // every screen breathes a little, each at its own pace, like footage playing
          float id = float(gl_InstanceID);
          float flick = 0.93 + 0.07 * sin(uTime * (1.1 + fract(id * 0.618) * 2.3) + id * 1.7);
          vDim = aDim * flick;
          vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vY = world.y;
          #ifdef MIRROR
            world.y = -world.y;
          #endif
          vec4 mv = viewMatrix * world;
          vDepth = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas;
        uniform vec3 uFog;
        uniform vec2 uFogRange;
        uniform vec3 uGlow;
        uniform float uHouse; uniform float uSoft; uniform float uNear;
        varying vec2 vUv;
        varying vec4 vCell;
        varying float vDim;
        varying float vY;
        varying float vDepth;
        varying float vShape;
        ${ROUND_BOX}
        void main() {
          vec2 p = (vUv - 0.5) * vec2(vShape, 1.0);
          float d = roundBox(p, vec2(0.5 * vShape, 0.5), 0.03 * max(1.0, vShape));
          if (d > 0.0) discard;
          #ifdef MIRROR
            // polished, not a mirror: the picture smears and dies away with height
            vec3 col = texture2D(uAtlas, vCell.xy + vUv * vCell.zw, 3.5).rgb * exp(-vY * 0.13);
          #else
            vec3 col = texture2D(uAtlas, vCell.xy + vUv * vCell.zw).rgb;
          #endif
          col *= 1.0 - 0.32 * smoothstep(-0.05, 0.0, d);
          col *= vDim * mix(uHouse, 1.0, clamp(vDim - 1.0, 0.0, 1.0)); // a screen flaring white ignores the house lights
          col += uGlow * 0.16 * exp(-vY * 0.28) * clamp(vDim, 0.25, 1.0);
          float blur = clamp(uSoft + uNear * smoothstep(9.0, 2.5, vDepth), 0.0, 1.0);
          gl_FragColor = vec4(mix(col, uFog, smoothstep(uFogRange.x, uFogRange.y, vDepth)), 1.0 - blur);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.InstancedMesh(geo, material(false), n);
    this.mesh.frustumCulled = false;
    this.mirror = new THREE.InstancedMesh(geo, material(true), n);
    this.mirror.instanceMatrix = this.mesh.instanceMatrix; // the same panels
    this.mirror.frustumCulled = false;
    this.picture = new Int32Array(n);
    this.shown = new Uint8Array(n);
    this.panels.forEach((p, i) => { this.picture[i] = p.picture; this.restoreCell(i); });
  }

  /** The panel that covers place c of row r. */
  panelAt(r: number, c: number): number { return this.at[r][((c % WALL.cols) + WALL.cols) % WALL.cols]; }

  /** Where panel i's centre is now (the middle of its places) and its yaw. */
  poseOf(i: number, turnDeg: number) {
    const p = this.panels[i];
    return slotPose(p.r, p.c + (p.span - 1) / 2, turnDeg);
  }

  /** The picture a panel (by instance id) normally shows. */
  cellOf(instance: number): number { return instance >= 0 && instance < this.picture.length ? this.picture[instance] : -1; }

  /** Shows another picture on a panel for a while, at that picture's shape. */
  setCellPicture(i: number, cell: [number, number, number, number], wide = false) {
    this.cells.setXYZW(i, ...cell);
    this.cells.needsUpdate = true;
    this.shown[i] = wide ? 1 : 0;
  }

  /** Puts a panel's own picture back. */
  restoreCell(i: number) {
    const k = this.picture[i];
    this.setCellPicture(i, this.atlas.cell(k), this.atlas.isWide(k));
  }

  /** The size of panel i as it is now: 9:16, or 16:9 across its two places while it shows a wide picture. */
  sizeOf(i: number): [number, number] {
    if (!this.shown[i]) return [WALL.panelW, WALL.panelH];
    return this.panels[i].span === 2 ? WIDE_PANEL : WIDE_SMALL;
  }

  /** A panel's brightness: 1 lit, 0 an empty slot. */
  setDim(i: number, v: number) {
    if (this.dims.getX(i) !== v) { this.dims.setX(i, v); this.dims.needsUpdate = true; }
  }

  /** Turns every row: `scroll` in viewport heights, `time` in seconds. */
  place(scroll: number, time: number) {
    const turns = Array.from({ length: WALL.rows }, (_, r) => rowTurn(r, scroll, time));
    this.panels.forEach((p, i) => {
      const pose = slotPose(p.r, p.c + (p.span - 1) / 2, turns[p.r]);
      const [w, h] = this.sizeOf(i);
      this.m.makeRotationY(pose.yaw).scale(this.scale.set(w / WALL.panelW, h / WALL.panelH, 1));
      this.m.setPosition(pose.x, pose.y, pose.z);
      this.mesh.setMatrixAt(i, this.m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** The floor: dark and polished, a pool of blue light where he stands. The lower you look across it, the more of the
 *  wall it gives back; the big screen lays its own colour on it. */
export function makeFloor(): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uInner: { value: new THREE.Color("#4a80ff") }, uOuter: { value: new THREE.Color("#0c2cb4") }, uEdge: { value: new THREE.Color("#02041a") },
      uFig: { value: new THREE.Vector2() }, uRadius: { value: WALL.radius },
      uHouse: { value: 1 },
      uScreen: { value: new THREE.Color(0, 0, 0) }, uScreenAt: { value: new THREE.Vector2() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uInner; uniform vec3 uOuter; uniform vec3 uEdge; uniform vec2 uFig; uniform float uRadius;
      uniform float uHouse; uniform vec3 uScreen; uniform vec2 uScreenAt;
      varying vec3 vW;
      void main() {
        float r = length(vW.xz) / uRadius;
        vec2 him = vW.xz - uFig;
        float d2 = dot(him, him);
        // a lamp high up the well: a bright pool round him, falling away to near black at the wall
        vec3 col = mix(uEdge, uOuter, exp(-d2 / 34.0));
        col = mix(col, uInner, 0.8 * exp(-d2 / 7.5));
        col *= uHouse * (1.0 - 0.75 * smoothstep(0.8, 1.0, r));
        // soft contact shadow round his feet (his long shadow is drawn separately)
        col *= 1.0 - 0.6 * exp(-d2 / 0.16);
        // the big screen's light lying on the floor before him
        vec2 s = vW.xz - uScreenAt;
        col += uScreen * exp(-dot(s, s) / 16.0);
        // polish: near nothing straight down, a good part of the light at a low angle
        float facing = clamp(normalize(cameraPosition - vW).y, 0.0, 1.0);
        float shine = 0.04 + 0.62 * pow(1.0 - facing, 3.0);
        gl_FragColor = vec4(col, 1.0 - shine);
        #include <colorspace_fragment>
      }`,
    // the floor lets the reflection under it through, but its own pixels are always in focus
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(WALL.radius + 0.05, 128), mat);
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = -1; // before his shadow and the glows that lie over it
  return floor;
}

/** Cover-fit of a picture of aspect `ta` in a panel of aspect `pa`: scale and offset of the texture coordinates. */
export function coverFit(ta: number, pa: number): THREE.Vector4 {
  return ta > pa ? new THREE.Vector4(pa / ta, 1, (1 - pa / ta) / 2, 0) : new THREE.Vector4(1, ta / pa, 0, (1 - ta / pa) / 2);
}

/** The screen taken off the wall: plays a video in a glowing frame and swaps videos through vertical strips. */
export class Featured {
  readonly group = new THREE.Group();
  readonly uniforms;
  private readonly glowUniforms;
  private readonly screen: THREE.Mesh;
  private readonly glow: THREE.Mesh;

  constructor(atlas: Atlas, a: THREE.Texture, b: THREE.Texture) {
    this.uniforms = {
      uA: { value: a }, uB: { value: b }, uAtlas: { value: atlas.texture },
      uCellA: { value: new THREE.Vector4() }, uCellB: { value: new THREE.Vector4() },
      uReadyA: { value: 0 }, uReadyB: { value: 0 },
      uFitA: { value: new THREE.Vector4(1, 1, 0, 0) }, uFitB: { value: new THREE.Vector4(1, 1, 0, 0) },
      uColA: { value: new THREE.Color("#ff7a1a") }, uColB: { value: new THREE.Color("#ff7a1a") },
      uMix: { value: 0 }, uSize: { value: new THREE.Vector2(1, 1) }, uFrame: { value: 0.045 },
      uSharp: { value: 1 }, // 1 in focus .. 0 out of focus: the focus is pulled from one video to the next
    };
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uA; uniform sampler2D uB; uniform sampler2D uAtlas;
        uniform vec4 uCellA; uniform vec4 uCellB; uniform float uReadyA; uniform float uReadyB;
        uniform vec4 uFitA; uniform vec4 uFitB; uniform vec3 uColA; uniform vec3 uColB;
        uniform float uMix; uniform vec2 uSize; uniform float uFrame; uniform float uSharp;
        varying vec2 vUv;
        ${ROUND_BOX}
        float hash(float n) { return fract(sin(n * 91.345) * 47453.21); }
        // a video arrives as it is stored, not in linear light like the pictures (three.js leaves that to the
        // material); without this every video is washed out
        vec3 light(vec3 c) { return mix(pow((c + 0.055) / 1.055, vec3(2.4)), c / 12.92, vec3(lessThanEqual(c, vec3(0.04045)))); }
        vec3 pickA(vec2 uv) {
          vec3 v = light(texture2D(uA, uv * uFitA.xy + uFitA.zw).rgb);
          return mix(texture2D(uAtlas, uCellA.xy + uv * uCellA.zw).rgb, v, uReadyA);
        }
        vec3 pickB(vec2 uv) {
          vec3 v = light(texture2D(uB, uv * uFitB.xy + uFitB.zw).rgb);
          return mix(texture2D(uAtlas, uCellB.xy + uv * uCellB.zw).rgb, v, uReadyB);
        }
        void main() {
          vec2 p = (vUv - 0.5) * uSize;
          float d = roundBox(p, uSize * 0.5, 0.07);
          if (d > 0.0) discard;
          // the swap: the screen is cut in vertical strips that flip one after another, each sliding a little
          float i = floor(vUv.x * 18.0);
          float local = clamp((uMix - hash(i) * 0.55) / 0.45, 0.0, 1.0);
          float bump = sin(local * 3.14159);
          vec2 uv = clamp(vUv + vec2(0.0, (hash(i + 7.0) - 0.5) * 0.22 * bump), 0.0, 1.0);
          vec3 frame = mix(uColA, uColB, smoothstep(0.15, 0.85, uMix));
          vec3 col = local > 0.5 ? pickB(uv) : pickA(uv);
          col += bump * 0.9 * frame;
          // a thin line of light round the picture, hot at its heart
          col = mix(col, frame * 1.5, smoothstep(-uFrame - 0.012, -uFrame, d));
          gl_FragColor = vec4(col, uSharp);
          #include <colorspace_fragment>
        }`,
    }));
    this.glowUniforms = { uCol: this.uniforms.uColA, uColB: this.uniforms.uColB, uMix: this.uniforms.uMix, uSize: { value: new THREE.Vector2(1, 1) }, uPad: { value: 5 }, uOpacity: { value: 1 } };
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: this.glowUniforms,
      transparent: true, depthWrite: false, ...ADD_LIGHT,
      vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uCol; uniform vec3 uColB; uniform float uMix; uniform vec2 uSize; uniform float uPad; uniform float uOpacity;
        varying vec2 vUv;
        ${ROUND_BOX}
        void main() {
          vec2 outer = uSize + vec2(uPad);
          float d = roundBox((vUv - 0.5) * outer, uSize * 0.5, 0.07);
          // close to the frame a tight glow, then a wide haze that is gone before the plane ends
          float a = d > 0.0 ? (exp(-d * 4.0) * 0.4 + exp(-d * 1.1) * 0.16) * smoothstep(uPad * 0.5, uPad * 0.2, d) : 0.0;
          vec3 col = mix(uCol, uColB, smoothstep(0.15, 0.85, uMix));
          gl_FragColor = vec4(col * a * uOpacity, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.glow.position.z = -0.01;
    this.group.add(this.glow, this.screen);
  }

  /** Sets the screen's size in world units (the frame and the glow follow). */
  size(w: number, h: number) {
    this.uniforms.uSize.value.set(w, h);
    this.screen.scale.set(w, h, 1);
    const pad = this.glowUniforms.uPad.value;
    this.glowUniforms.uSize.value.set(w, h);
    this.glow.scale.set(w + pad, h + pad, 1);
  }

  glowOpacity(v: number) { this.glowUniforms.uOpacity.value = v; }
}
