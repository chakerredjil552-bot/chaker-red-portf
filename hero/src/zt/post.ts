/*
 * The lens and the film, after the scene is drawn: what is out of focus melts into soft discs, bright screens bloom,
 * fast moves streak toward the centre (a zoom blur), the colours split a little toward the edges, the highlights roll
 * off like film instead of clipping, the corners darken and a fine grain lies over the midtones, never the blacks.
 *
 * First the edges are smoothed by one pass over the finished scene: drawing every pixel four times over for that took
 * more than half of each frame on a laptop.
 *
 * The scene is drawn into an HDR target, so a screen pushed above white (the flash) glows hard. Its alpha says how
 * sharp each pixel is (1 in focus, 0 fully out), so what is in focus never bleeds into what is not.
 */

import * as THREE from "three";

const VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export interface Look {
  bloom: number;  // strength of the glow
  focus: boolean; // whether what is out of focus is blurred
  zoom: number;   // 0..~0.08, streaks toward the centre while the camera rushes
  chroma: number; // colour split at the edges
  vignette: number;
  time: number;
  leak: number;   // 0.. a light blooming in from the bottom left corner
  fade: number;   // 0 black .. 1 the picture
}

export class Post {
  private readonly raw: THREE.WebGLRenderTarget;   // the scene as drawn
  private readonly scene: THREE.WebGLRenderTarget; // and with its edges smoothed
  private readonly a: THREE.WebGLRenderTarget;
  private readonly b: THREE.WebGLRenderTarget;
  private readonly small: THREE.WebGLRenderTarget;
  private readonly soft: THREE.WebGLRenderTarget;
  private readonly quad: THREE.Mesh;
  private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly stage = new THREE.Scene();
  private readonly edges: THREE.ShaderMaterial;
  private readonly bright: THREE.ShaderMaterial;
  private readonly blur: THREE.ShaderMaterial;
  private readonly shrink: THREE.ShaderMaterial;
  private readonly defocus: THREE.ShaderMaterial;
  private readonly final: THREE.ShaderMaterial;
  private readonly size = new THREE.Vector2();

  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly scale: number, light = false) {
    const opts = { type: THREE.HalfFloatType, depthBuffer: false } as const;
    // with a stencil, so his shadow darkens each pixel once
    this.raw = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, stencilBuffer: true });
    this.scene = new THREE.WebGLRenderTarget(1, 1, opts);
    this.a = new THREE.WebGLRenderTarget(1, 1, opts);
    this.b = new THREE.WebGLRenderTarget(1, 1, opts);
    this.small = new THREE.WebGLRenderTarget(1, 1, opts);
    this.soft = new THREE.WebGLRenderTarget(1, 1, opts);
    // where the brightness jumps, a blend along the edge (FXAA); everywhere else the pixel as it is
    this.edges = new THREE.ShaderMaterial({
      vertexShader: VERT, depthTest: false,
      uniforms: { tMap: { value: null }, uPx: { value: new THREE.Vector2() } },
      fragmentShader: /* glsl */ `
        uniform sampler2D tMap; uniform vec2 uPx; varying vec2 vUv;
        // brightness as the eye takes it, so an edge in the dark counts as much as one in the light
        float luma(vec3 c) { return sqrt(min(dot(c, vec3(0.299, 0.587, 0.114)), 1.5)); }
        void main() {
          vec4 mid = texture2D(tMap, vUv);
          float m = luma(mid.rgb);
          float nw = luma(texture2D(tMap, vUv + vec2(-0.5, 0.5) * uPx).rgb), ne = luma(texture2D(tMap, vUv + vec2(0.5, 0.5) * uPx).rgb);
          float sw = luma(texture2D(tMap, vUv + vec2(-0.5, -0.5) * uPx).rgb), se = luma(texture2D(tMap, vUv + vec2(0.5, -0.5) * uPx).rgb);
          float lo = min(m, min(min(nw, ne), min(sw, se))), hi = max(m, max(max(nw, ne), max(sw, se)));
          gl_FragColor = mid;
          if (hi - lo > max(0.02, hi * 0.08)) {
            vec2 dir = vec2((sw + se) - (nw + ne), (nw + sw) - (ne + se));
            float least = 1.0 / (min(abs(dir.x), abs(dir.y)) + max((nw + ne + sw + se) * 0.03, 0.008));
            dir = clamp(dir * least, vec2(-8.0), vec2(8.0)) * uPx;
            vec4 near = 0.5 * (texture2D(tMap, vUv - dir / 6.0) + texture2D(tMap, vUv + dir / 6.0));
            vec4 wide = 0.5 * near + 0.25 * (texture2D(tMap, vUv - dir * 0.5) + texture2D(tMap, vUv + dir * 0.5));
            float w = luma(wide.rgb);
            gl_FragColor = w < lo || w > hi ? near : wide;
          }
        }`,
    });
    this.bright = new THREE.ShaderMaterial({
      vertexShader: VERT, depthTest: false,
      uniforms: { tMap: { value: null }, uThreshold: { value: 0.72 } },
      fragmentShader: /* glsl */ `
        uniform sampler2D tMap; uniform float uThreshold; varying vec2 vUv;
        void main() {
          vec3 c = texture2D(tMap, vUv).rgb;
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
          gl_FragColor = vec4(min(c, vec3(4.0)) * smoothstep(uThreshold, uThreshold + 0.6, l), 1.0);
        }`,
    });
    this.blur = new THREE.ShaderMaterial({
      vertexShader: VERT, depthTest: false,
      uniforms: { tMap: { value: null }, uDir: { value: new THREE.Vector2() } },
      fragmentShader: /* glsl */ `
        uniform sampler2D tMap; uniform vec2 uDir; varying vec2 vUv;
        void main() {
          vec3 c = texture2D(tMap, vUv).rgb * 0.227;
          c += (texture2D(tMap, vUv + uDir * 1.385).rgb + texture2D(tMap, vUv - uDir * 1.385).rgb) * 0.316;
          c += (texture2D(tMap, vUv + uDir * 3.231).rgb + texture2D(tMap, vUv - uDir * 3.231).rgb) * 0.07;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    // out of focus, first the picture made small: only what is out of focus goes into it, so the man and the big
    // screen, both sharp, leave no smear round them. Averaged down, so a speck of dust melts instead of printing the
    // pattern of the samples
    this.shrink = new THREE.ShaderMaterial({
      vertexShader: VERT, depthTest: false,
      uniforms: { tMap: { value: null }, uPx: { value: new THREE.Vector2() } },
      fragmentShader: /* glsl */ `
        uniform sampler2D tMap; uniform vec2 uPx; varying vec2 vUv;
        vec4 one(vec2 d) {
          vec4 c = texture2D(tMap, vUv + d * uPx);
          float w = clamp(1.0 - c.a, 0.0, 1.0);
          return vec4(min(c.rgb, vec3(3.0)) * w, w);
        }
        void main() {
          gl_FragColor = 0.25 * (one(vec2(-0.75, -0.75)) + one(vec2(0.75, -0.75)) + one(vec2(-0.75, 0.75)) + one(vec2(0.75, 0.75)));
        }`,
    });
    // then a disc of samples over the small picture
    this.defocus = new THREE.ShaderMaterial({
      vertexShader: VERT, depthTest: false, defines: { TAPS: light ? 12 : 18 },
      uniforms: { tMap: { value: null }, uRadius: { value: new THREE.Vector2() } },
      fragmentShader: /* glsl */ `
        uniform sampler2D tMap; uniform vec2 uRadius; varying vec2 vUv;
        void main() {
          vec4 sum = vec4(0.0);
          for (int i = 0; i < TAPS; i++) {
            float k = float(i) + 0.5, r = sqrt(k / float(TAPS)), t = k * 2.39996;
            // already weighed by how far out of focus it is; it reaches this far only if its own disc is that big
            vec4 c = texture2D(tMap, vUv + vec2(cos(t), sin(t)) * r * uRadius);
            sum += c * smoothstep(r - 0.35, r + 0.05, c.a);
          }
          gl_FragColor = vec4(sum.rgb / max(sum.a, 1e-4), min(1.0, sum.a));
        }`,
    });
    this.final = new THREE.ShaderMaterial({
      vertexShader: VERT, depthTest: false, defines: { TAPS: light ? 6 : 9 },
      uniforms: {
        tScene: { value: null }, tBloom: { value: null }, tSoft: { value: null }, uFocus: { value: 1 }, uBloom: { value: 0.9 }, uZoom: { value: 0 },
        uChroma: { value: 0 }, uVignette: { value: 0.5 }, uTime: { value: 0 }, uLeak: { value: 0 }, uAspect: { value: 1 }, uFade: { value: 1 },
      },
      fragmentShader: /* glsl */ `
        uniform sampler2D tScene; uniform sampler2D tBloom; uniform sampler2D tSoft;
        uniform float uBloom; uniform float uZoom; uniform float uChroma; uniform float uVignette; uniform float uTime;
        uniform float uLeak; uniform float uAspect; uniform float uFade; uniform float uFocus;
        varying vec2 vUv;
        vec3 lens(vec2 uv) {
          vec4 c = texture2D(tScene, uv);
          vec4 s = texture2D(tSoft, uv);
          return mix(c.rgb, s.rgb, uFocus * smoothstep(0.02, 0.3, 1.0 - c.a) * step(0.001, s.a));
        }
        vec3 pick(vec2 uv) {
          vec2 d = uv - 0.5;
          float k = uChroma * dot(d, d);
          return vec3(lens(uv - d * k).r, lens(uv).g, lens(uv + d * k).b);
        }
        // film: straight up to a bright tone, then an ever flatter shoulder, so white never clips hard
        vec3 shoulder(vec3 c) {
          vec3 over = max(c - 0.75, 0.0);
          return min(c, 0.75) + 0.25 * (1.0 - exp(-over / 0.25));
        }
        void main() {
          vec3 col = pick(vUv);
          if (uZoom > 0.0005) {
            // streaks toward the centre: the faster the camera, the longer
            vec2 dir = (vec2(0.5) - vUv) * uZoom;
            // the colour split on the first sample only: one look up per tap, not three
            for (int i = 1; i < TAPS; i++) col += lens(vUv + dir * (float(i) / float(TAPS - 1)));
            col /= float(TAPS);
          }
          col += texture2D(tBloom, vUv).rgb * uBloom;
          float v = smoothstep(1.05, 0.28, length((vUv - 0.5) * vec2(1.2, 1.0)));
          col *= mix(1.0 - uVignette, 1.0, v);
          // the flare: a soft, blurred light pouring in from the bottom left corner, warm white at its heart, with a
          // faint streak along the bottom
          if (uLeak > 0.001) {
            vec2 p = vUv * vec2(uAspect, 1.0) - vec2(-0.08, -0.12);
            float core = exp(-dot(p, p) / 0.09);
            float wide = exp(-dot(p, p) / 0.55);
            float streak = exp(-pow(vUv.y + 0.02, 2.0) / 0.012) * exp(-vUv.x * 1.6);
            vec3 warm = vec3(1.0, 0.86, 0.68);
            col += uLeak * warm * (1.6 * core + 0.55 * wide + 0.5 * streak);
          }
          col = shoulder(max(col, 0.0));
          // the grade: the deepest shadows lean blue, everything else is left as the videos were made
          float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
          col += vec3(-0.0006, 0.0002, 0.0022) * (1.0 - smoothstep(0.0, 0.08, l));
          col = max(col, 0.0) * uFade;
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
          // grain, on the finished picture like on a print: in the midtones, hardly any in black or white
          float tone = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
          float g = fract(sin(dot(floor(gl_FragCoord.xy) + fract(uTime * 13.7) * 311.0, vec2(12.9898, 78.233))) * 43758.5453);
          gl_FragColor.rgb += (g - 0.5) * (0.008 + 0.13 * tone * (1.0 - tone)) * uFade;
        }`,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.final);
    this.quad.frustumCulled = false;
    this.stage.add(this.quad);
  }

  resize() {
    this.renderer.getDrawingBufferSize(this.size);
    const w = Math.max(1, this.size.x), h = Math.max(1, this.size.y);
    this.raw.setSize(w, h);
    this.scene.setSize(w, h);
    const bw = Math.max(1, Math.round(w * this.scale)), bh = Math.max(1, Math.round(h * this.scale));
    this.a.setSize(bw, bh);
    this.b.setSize(bw, bh);
    const sw = Math.max(1, Math.round(w / 3)), sh = Math.max(1, Math.round(h / 3));
    this.small.setSize(sw, sh);
    this.soft.setSize(sw, sh);
  }

  /** Builds the shaders of `what` for the target the scene is drawn into, off the main thread where the browser can.
   *  three.js builds a different shader for the page than for a target: built for the wrong one, it is built again in
   *  the middle of the first move. */
  build(what: THREE.Object3D, camera: THREE.Camera, scene?: THREE.Scene): Promise<unknown> {
    this.renderer.setRenderTarget(this.raw);
    const done = this.renderer.compileAsync(what, camera, scene);
    this.renderer.setRenderTarget(null);
    return done;
  }

  /** And every shader of the lens itself. */
  buildLens(): Promise<unknown> {
    const all = [this.edges, this.bright, this.blur, this.shrink, this.defocus].map((m) => {
      this.quad.material = m;
      return this.build(this.stage, this.cam);
    });
    this.quad.material = this.final;
    all.push(this.renderer.compileAsync(this.stage, this.cam));
    return Promise.all(all);
  }

  private pass(mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.stage, this.cam);
  }

  render(scene: THREE.Scene, camera: THREE.Camera, look: Look) {
    const r = this.renderer;
    r.setRenderTarget(this.raw);
    r.render(scene, camera);
    this.edges.uniforms.tMap.value = this.raw.texture;
    this.edges.uniforms.uPx.value.set(1 / Math.max(1, this.size.x), 1 / Math.max(1, this.size.y));
    this.pass(this.edges, this.scene);
    // glow: the bright parts, small, blurred each way, wider every time (skipped when the glow is off)
    if (look.bloom > 0) {
      this.bright.uniforms.tMap.value = this.scene.texture;
      this.pass(this.bright, this.a);
      const px = 1 / this.a.width, py = 1 / this.a.height;
      for (let i = 0; i < 3; i++) {
        const spread = 1 + i * 1.4;
        this.blur.uniforms.tMap.value = this.a.texture; this.blur.uniforms.uDir.value.set(px * spread, 0);
        this.pass(this.blur, this.b);
        this.blur.uniforms.tMap.value = this.b.texture; this.blur.uniforms.uDir.value.set(0, py * spread);
        this.pass(this.blur, this.a);
      }
    }
    if (look.focus) {
      const aspect = this.size.x / Math.max(1, this.size.y), rad = 0.0125;
      this.shrink.uniforms.tMap.value = this.scene.texture;
      this.shrink.uniforms.uPx.value.set(1 / Math.max(1, this.size.x), 1 / Math.max(1, this.size.y));
      this.pass(this.shrink, this.small);
      this.defocus.uniforms.tMap.value = this.small.texture;
      // round discs whatever the picture's shape, sized by its smaller side
      this.defocus.uniforms.uRadius.value.set(aspect > 1 ? rad / aspect : rad, aspect > 1 ? rad : rad * aspect);
      this.pass(this.defocus, this.soft);
    }
    const u = this.final.uniforms;
    u.tScene.value = this.scene.texture;
    u.tBloom.value = this.a.texture;
    u.tSoft.value = this.soft.texture;
    u.uFocus.value = look.focus ? 1 : 0;
    u.uBloom.value = look.bloom;
    u.uZoom.value = look.zoom;
    u.uChroma.value = look.chroma;
    u.uVignette.value = look.vignette;
    u.uTime.value = look.time % 100;
    u.uLeak.value = look.leak;
    u.uFade.value = look.fade;
    u.uAspect.value = this.size.x / Math.max(1, this.size.y);
    this.pass(this.final, null);
  }
}
