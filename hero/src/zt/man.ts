/*
 * The man on the floor: a real human figure (the CC0 mannequin of Quaternius' Universal Animation Library, dressed by
 * tools/man.ts in a long coat with a raised collar and short hair), drawn all black, the floor's light and the screen
 * before him catching his edges.
 *
 * He stands on one spot like a man waiting in a cinema: his weight on one leg, the other knee loose, a hand in his coat
 * pocket, his feet planted. Now and then his weight goes over to the other leg; he breathes; he looks up at the screen
 * and, once in a while, slowly round. When the screen flares white he lifts a hand against the light. His shoulders and
 * upper body follow his head a moment later, quietly, as a real turn does.
 *
 * He can also walk (the hero does not use it now): a motion-captured cycle played by the distance he moves, never by
 * the clock, so his feet stay planted.
 *
 * The same skinned mesh is drawn twice more: flattened onto the floor along the light, his shadow, and upside down
 * under the floor, his reflection.
 */

import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clamp01, smoother } from "./plan.ts";

/** Metres covered by one cycle of the walk clip (two steps): its planted foot moves back 1.05 m/s for 1.333 s. */
export const STRIDE = 1.4;
/** The clips in man.glb. */
export const CLIP = { idle: "Idle_Loop", walk: "Walk_Formal_Loop", reach: "Interact" } as const;
/** Where in the reach clip his arm is furthest out. */
export const REACH_PEAK = 0.82;
/** The walk clip's two passing moments, half a cycle apart: the arms hang straight between them. */
const PASSING = [0.333, 1.0];
const ARM = /^DEF-(shoulder|upper_arm|forearm|hand|f_[a-z]+\d*|thumb\d*)([LR])\.(quaternion|position)$/;

export interface Drive {
  dist: number;  // metres walked so far: where the legs are in the stride
  walk: number;  // 0 standing .. 1 walking
  reach: number; // 0 .. 1 his left arm out toward the screen
  look: number;  // head turn, radians, + to his left
  lift: number;  // head up, radians
  dt: number;    // seconds since the last frame; 0 holds him still
  coverL?: number; // 0 .. 1 his left hand up in front of his face
  coverR?: number; // 0 .. 1 his right hand up in front of his face
  time?: number;   // seconds: his breathing and the slow shift of his weight
}

/** Which leg carries him, -1 (left) .. 1 (right). He stands on one for a good while, then lets himself over onto the
 *  other in about two and a half seconds, like anyone who has been standing a while. */
export const SHIFT_PERIOD = 27;
export function weightOn(t: number): number {
  const u = ((t % SHIFT_PERIOD) + SHIFT_PERIOD) % SHIFT_PERIOD;
  return 1 - 1.7 * (smoother((u - 12) / 2.6) - smoother((u - 23) / 2.6));
}

/** Where he glances while he stands, [seconds, turn]: most of the time ahead, at the screen; then slowly to one side,
 *  held, and back; to the other; and once in a while round over his shoulder, so his profile shows. Each turn takes
 *  a second and a half or two, the pace of a man with time. */
const GLANCES: [number, number][] = [
  [0, 0], [6, 0], [7.6, 0.55], [10.2, 0.6], [12, 0], [18, 0], [19.7, -0.72], [22, -0.76], [23.9, 0], [30, 0],
  [32.3, 1.45], [34.4, 1.5], [36.8, 0], [40, 0],
];
/** Seconds before the pattern repeats. */
export const GLANCE_PERIOD = GLANCES[GLANCES.length - 1][0];
/** How quickly his shoulders and upper body catch up with his head (a spring, radians a second). */
const FOLLOW = 5.5;

export function glance(t: number): number {
  const u = ((t % GLANCE_PERIOD) + GLANCE_PERIOD) % GLANCE_PERIOD;
  let i = 0;
  while (i < GLANCES.length - 2 && GLANCES[i + 1][0] <= u) i++;
  const [t0, a] = GLANCES[i], [t1, b] = GLANCES[i + 1];
  return a + (b - a) * smoother((u - t0) / (t1 - t0));
}

/** How far his fingers are closed: 0 straight, 1 the fists the library gives him. A hand at rest is a little curled. */
const CURL = 0.4;
const FINGER = /^DEF-(f_|thumb)/;

/** How he stands, in his own frame (metres, he faces +z, his right is -x). */
export const STANCE = {
  // where his ankles are, and how far each foot turns out: the left a little forward and further out
  footL: { x: 0.142, z: 0.03, out: 0.4 },
  footR: { x: -0.112, z: -0.05, out: 0.14 },
  sway: 0.05,    // how far his hips go over the leg that carries him
  drop: 0.026,   // his hips a little lower than bolt upright, so the free knee can bend
  tilt: 0.075,   // that hip higher than the other, radians
  // his left hand: in his coat pocket, the elbow out and back
  pocket: { x: 0.155, y: 0.935, z: 0.03 },
  into: { x: 0.5, z: 0.2 },   // the way that hand points: down, this much inward and forward
};

/** Standing: his legs and body as the model was built (upright, square, feet flat), his arms and hands from the walk
 *  as they pass the body: hanging, relaxed. The library's own idle is a fighter's crouch, one foot behind the other. */
export function standing(idle: THREE.AnimationClip, walk: THREE.AnimationClip, model: THREE.Object3D): THREE.AnimationClip {
  const tracks = idle.tracks.map((tr) => {
    const dot = tr.name.lastIndexOf("."), prop = tr.name.slice(dot + 1) as "quaternion" | "position" | "scale";
    const Track = tr.constructor as new (name: string, times: number[], values: number[]) => THREE.KeyframeTrack;
    const w = ARM.test(tr.name) ? walk.tracks.find((x) => x.name === tr.name) : undefined;
    if (!w) {
      const bone = model.getObjectByName(tr.name.slice(0, dot));
      return bone ? new Track(tr.name, [0], bone[prop].toArray() as number[]) : tr;
    }
    // every track has its own interpolant (linear, or slerp for rotations); three.js leaves it out of the types
    const lerp = (w as unknown as { createInterpolant(): THREE.Interpolant }).createInterpolant();
    const at = (t: number): number[] => Array.from(lerp.evaluate(t) as ArrayLike<number>);
    const a = at(PASSING[0]), b = at(PASSING[1]);
    const v = a.slice();
    if (tr instanceof THREE.QuaternionKeyframeTrack) THREE.Quaternion.slerpFlat(v, 0, a, 0, b, 0, 0.5);
    else for (let i = 0; i < v.length; i++) v[i] = (a[i] + b[i]) / 2;
    // his fists let go
    const open = FINGER.test(tr.name) && prop === "quaternion" ? model.getObjectByName(tr.name.slice(0, dot)) : undefined;
    if (open) THREE.Quaternion.slerpFlat(v, 0, open.quaternion.toArray(), 0, v.slice(), 0, CURL);
    return new Track(tr.name, [0], v);
  });
  return new THREE.AnimationClip("stand", idle.duration, tracks);
}

/** Only his left arm of the reach clip: the rest of him keeps standing. */
export function reachArm(reach: THREE.AnimationClip): THREE.AnimationClip {
  return new THREE.AnimationClip("reach", reach.duration, reach.tracks.filter((t) => ARM.exec(t.name)?.[2] === "L"));
}

const VERT = /* glsl */ `
  #include <common>
  #include <skinning_pars_vertex>
  varying vec3 vN;
  varying vec3 vV;
  varying float vY;
  uniform float uMirror;
  void main() {
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    vec4 world = modelMatrix * vec4(transformed, 1.0);
    vY = world.y;
    vN = normalize(mat3(modelMatrix) * objectNormal);
    // his reflection: the same man upside down under the floor
    world.y *= uMirror; vN.y *= uMirror;
    vV = cameraPosition - world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
const FRAG = /* glsl */ `
  uniform vec3 uBase;
  uniform vec3 uRim;
  uniform vec3 uGlow;
  uniform vec3 uGlowDir;
  uniform float uFlash;
  varying vec3 vN;
  varying vec3 vV;
  varying float vY;
  void main() {
    vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
    float edge = 1.0 - abs(dot(n, normalize(vV)));
    // the floor lights him from below: its rim is strongest low down
    float low = 0.25 + 0.75 * smoothstep(2.2, 0.1, abs(vY));
    // the screen before him wraps round his edges, in its colour: strongest on the head and shoulders it hangs over
    float lit = (pow(edge, 4.0) + 0.02 * edge) * smoothstep(-0.35, 0.6, dot(n, uGlowDir)) * (0.45 + 0.55 * smoothstep(0.6, 2.4, abs(vY)));
    // a cold light from high up the well on his shoulders and hair, just enough to read the folds of the coat
    float top = max(0.0, n.y);
    vec3 cold = uRim * (0.012 * top + 0.22 * top * pow(edge, 3.0)) + vec3(0.0035, 0.004, 0.007) * max(0.0, dot(n, normalize(vV)));
    // a flash of white light: all of him lit for a moment, the edges brightest
    vec3 flash = vec3(1.0, 0.97, 0.92) * uFlash * (0.35 + 0.9 * pow(edge, 1.5));
    gl_FragColor = vec4(uBase + cold + uRim * pow(edge, 3.4) * low * 0.6 + uGlow * lit + flash, 1.0);
    #include <colorspace_fragment>
  }
`;

export class Man {
  /** Add this to the scene. */
  readonly group = new THREE.Group();
  /** His place and facing on the floor (yaw 0 faces +z). */
  readonly root = new THREE.Group();
  readonly material: THREE.ShaderMaterial;
  ready = false;
  private mixer?: THREE.AnimationMixer;
  private acts?: { stand: THREE.AnimationAction; walk: THREE.AnimationAction; reach: THREE.AnimationAction };
  private bones?: {
    waist: THREE.Bone; back: THREE.Bone; chest: THREE.Bone; neck: THREE.Bone; head: THREE.Bone; armL: THREE.Bone; armR: THREE.Bone;
    foreL: THREE.Bone; foreR: THREE.Bone; handL: THREE.Bone; handR: THREE.Bone; palmL: THREE.Bone;
    hips: THREE.Bone; thighL: THREE.Bone; thighR: THREE.Bone; shinL: THREE.Bone; shinR: THREE.Bone; footL: THREE.Bone; footR: THREE.Bone;
  };
  /** The upper body's share of the turn, a moment behind the head, and how fast it is turning. */
  private follow = 0;
  private followV = 0;
  /** The soles flat on the floor, the way the model was built: each foot's turn in his own frame, and its ankle's height. */
  private readonly flatFoot = { L: new THREE.Quaternion(), R: new THREE.Quaternion(), y: 0.104 };
  private readonly hipsAt = new THREE.Vector3();
  private mirror?: THREE.SkinnedMesh;
  private walkLength = 1;
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly shadowMaterial: THREE.MeshBasicMaterial;
  private readonly flat = new THREE.Matrix4();
  /** The clip's own pose of the bones moved on top of it (head turn, arms), from the last frame. */
  private readonly clipPose = Array.from({ length: 17 }, () => new THREE.Quaternion());
  private readonly ik = [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3());
  private readonly forward = new THREE.Vector3();
  private readonly elbow = new THREE.Vector3();

  /** `prepare` gets the model before it is shown, to build its shaders without a hitch (the page passes
   *  renderer.compileAsync). */
  constructor(url: string | null, light: THREE.Vector3, prepare?: (model: THREE.Object3D) => Promise<unknown>) {
    this.group.add(this.root);
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: THREE.DoubleSide,
      uniforms: {
        uBase: { value: new THREE.Color("#040508") },
        uRim: { value: new THREE.Color("#3f6dff") },
        uGlow: { value: new THREE.Color(0, 0, 0) },
        uGlowDir: { value: new THREE.Vector3(0, 0, -1) },
        uFlash: { value: 0 },
        uMirror: { value: 1 },
      },
    });
    this.shadowMaterial = shadowOf(light, this.flat);
    if (!url) return;
    new GLTFLoader().load(url, (g) => {
      if (!this.dress(g.scene, g.animations, false)) return;
      (prepare ? prepare(g.scene).catch(() => undefined) : Promise.resolve()).then(() => this.show(g.scene));
    }, undefined, () => { /* no model: the hero goes on without him */ });
  }

  private show(model: THREE.Object3D) {
    this.root.add(model);
    this.ready = true;
  }

  /** Puts the loaded model together and, unless `show` is false, puts him on the floor (the tests call this with a
   *  model parsed by hand). */
  dress(model: THREE.Object3D, clips: THREE.AnimationClip[], show = true): boolean {
    let body: THREE.SkinnedMesh | undefined;
    model.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) body = o as THREE.SkinnedMesh; });
    const clip = (n: string) => clips.find((c) => c.name === n);
    const idle = clip(CLIP.idle), walk = clip(CLIP.walk), reach = clip(CLIP.reach);
    if (!body || !idle || !walk || !reach) return false;
    body.material = this.material;
    body.frustumCulled = false;
    // the shadow: the same mesh on the same bones, flattened by its material; a child of the body, so it is skinned
    // exactly like him
    const shadow = new THREE.SkinnedMesh(body.geometry, this.shadowMaterial);
    shadow.bind(body.skeleton, body.bindMatrix);
    shadow.frustumCulled = false;
    shadow.renderOrder = 1;
    body.add(shadow);
    // the reflection: the same again, upside down under the floor; it shares his lights
    const under = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { ...this.material.uniforms, uMirror: { value: -1 } },
    });
    this.mirror = new THREE.SkinnedMesh(body.geometry, under);
    this.mirror.bind(body.skeleton, body.bindMatrix);
    this.mirror.frustumCulled = false;
    body.add(this.mirror);
    const find = (n: string) => model.getObjectByName(n) as THREE.Bone;
    this.bones = {
      waist: find("DEF-spine001"), back: find("DEF-spine002"), chest: find("DEF-spine003"), neck: find("DEF-neck"),
      head: find("DEF-head"), armL: find("DEF-upper_armL"), armR: find("DEF-upper_armR"),
      foreL: find("DEF-forearmL"), foreR: find("DEF-forearmR"), handL: find("DEF-handL"), handR: find("DEF-handR"), palmL: find("DEF-f_middle01L"),
      hips: find("DEF-hips"), thighL: find("DEF-thighL"), thighR: find("DEF-thighR"), shinL: find("DEF-shinL"), shinR: find("DEF-shinR"),
      footL: find("DEF-footL"), footR: find("DEF-footR"),
    };
    // his feet as the model was built, flat on the floor, before any clip moves them
    model.updateMatrixWorld(true);
    const own = model.getWorldQuaternion(new THREE.Quaternion()).invert();
    this.bones.footL.getWorldQuaternion(this.flatFoot.L).premultiply(own);
    this.bones.footR.getWorldQuaternion(this.flatFoot.R).premultiply(own);
    this.flatFoot.y = model.worldToLocal(this.bones.footL.getWorldPosition(new THREE.Vector3())).y;
    this.mixer = new THREE.AnimationMixer(model);
    this.acts = {
      stand: this.mixer.clipAction(standing(idle, walk, model)),
      walk: this.mixer.clipAction(walk),
      reach: this.mixer.clipAction(reachArm(reach)),
    };
    for (const a of Object.values(this.acts)) a.play();
    // the walk and the reach are placed by hand: by the distance walked and by how far he reaches
    this.acts.walk.timeScale = 0;
    this.acts.reach.timeScale = 0;
    this.walkLength = walk.duration;
    this.mixer.update(0);
    this.moved().forEach((b, i) => this.clipPose[i].copy(b.quaternion));
    this.hipsAt.copy(this.bones.hips.position);
    if (show) this.show(model);
    return true;
  }

  /** His shadow: thrown along `light` (it can turn), as dark as `opacity` (0 hides it). */
  shadow(light: THREE.Vector3, opacity: number) {
    flatten(this.flat, light);
    this.shadowMaterial.opacity = opacity;
    this.shadowMaterial.visible = opacity > 0.004;
  }

  /** A flash of white light over him: 0 none. */
  flash(v: number) { this.material.uniforms.uFlash.value = v; }

  /** Whether his reflection is drawn (only while the floor under him is in the picture). */
  reflect(on: boolean) { if (this.mirror) this.mirror.visible = on; }

  /** The screen's light on his edges: its colour times how bright, and the way to it (world). */
  light(color: THREE.Color, strength: number, toward: THREE.Vector3) {
    this.material.uniforms.uGlow.value.copy(color).multiplyScalar(strength);
    this.material.uniforms.uGlowDir.value.copy(toward).normalize();
  }

  update(d: Drive) {
    const { mixer, acts, bones } = this;
    if (!mixer || !acts || !bones) return;
    const w = clamp01(d.walk), r = Math.min(0.995, clamp01(d.reach));
    acts.walk.time = ((((d.dist / STRIDE) % 1) + 1) % 1) * this.walkLength;
    acts.reach.time = r * REACH_PEAK;
    acts.stand.setEffectiveWeight(1 - w);
    acts.walk.setEffectiveWeight(w);
    // the arm's share of the pose is r: the other two always add up to 1
    acts.reach.setEffectiveWeight(r / (1 - r));
    // the mixer only writes a bone when its value changed, so the last frame's head turn is taken off first, or
    // the turns would pile up while he stands still
    const turned = this.moved();
    turned.forEach((b, i) => b.quaternion.copy(this.clipPose[i]));
    bones.hips.position.copy(this.hipsAt);
    mixer.update(d.dt);
    turned.forEach((b, i) => this.clipPose[i].copy(b.quaternion));
    this.hipsAt.copy(bones.hips.position);

    // the head on top of the clip: up toward the wall about his own right, then round about the vertical. The head
    // and neck lead; the chest, back and waist follow a moment later and less, so the shoulders turn quietly with it
    if (d.dt > 0) {
      const x = this.follow - d.look, k = (this.followV + FOLLOW * x) * d.dt, e = Math.exp(-FOLLOW * d.dt);
      this.followV = (this.followV - FOLLOW * k) * e;
      this.follow = d.look + (x + k) * e;
    }
    this.root.updateWorldMatrix(true, true);
    this.root.getWorldQuaternion(this.q);
    this.right.set(-1, 0, 0).applyQuaternion(this.q);
    this.forward.set(0, 0, 1).applyQuaternion(this.q);
    const t = d.time ?? 0, breath = Math.sin((t * Math.PI * 2) / 4.4);
    if (w < 0.01) this.stand(weightOn(t), breath);
    // the mannequin holds his arms a little out from his sides: closer in, they hang like a slim man's in a coat
    this.turn(bones.armL, this.forward, -0.1 * (1 - r));
    this.turn(bones.armR, this.forward, 0.1);
    this.turn(bones.neck, this.right, d.lift * 0.4);
    this.turn(bones.head, this.right, d.lift * 0.6);
    const up = THREE.Object3D.DEFAULT_UP;
    // the face and neck take a little over half the turn, the chest, back and waist the rest: looking behind him,
    // his head goes round about 60 degrees on his shoulders and his upper body about 45 on his hips
    this.turn(bones.waist, up, this.follow * 0.09);
    this.turn(bones.back, up, this.follow * 0.13);
    this.turn(bones.chest, up, this.follow * 0.2);
    this.turn(bones.neck, up, d.look * 0.25);
    this.turn(bones.head, up, d.look * 0.33);

    // his left hand in his coat pocket, unless it has something else to do
    const cl = clamp01(d.coverL ?? 0) * (1 - r), cr = clamp01(d.coverR ?? 0);
    const pocket = (1 - w) * (1 - r);
    if (pocket > 0.01) {
      const p = STANCE.pocket;
      this.ik[3].set(p.x, p.y, p.z);
      this.root.localToWorld(this.ik[3]);
      // it goes with his hips as his weight shifts
      this.ik[3].addScaledVector(this.right, STANCE.sway * 0.8 * weightOn(t) * this.root.scale.x);
      this.elbow.copy(this.right).multiplyScalar(-1).addScaledVector(this.forward, -0.75);
      this.limb(bones.armL, bones.foreL, bones.handL, pocket, this.elbow);
      // and points down into it, under the cloth
      const k = STANCE.into;
      const from = bones.palmL.getWorldPosition(this.ik[4]).sub(bones.handL.getWorldPosition(this.ik[5])).normalize();
      const to = this.elbow.copy(up).multiplyScalar(-1).addScaledVector(this.right, k.x).addScaledVector(this.forward, k.z).normalize();
      this.aim(bones.handL, from, to.lerp(from, 1 - pocket).normalize());
    }
    // a hand up in front of his face, following his face as he looks round
    if (cl > 0 || cr > 0) {
      const yaw = this.follow * 0.42 + d.look * 0.58;
      const fwd = this.ik[4].copy(this.forward).applyAxisAngle(up, yaw);
      const side = this.ik[5].copy(this.right).applyAxisAngle(up, yaw); // his right
      if (cr > 0) this.shield(bones.armR, bones.foreR, bones.handR, cr, fwd, side, 1);
      if (cl > 0) this.shield(bones.armL, bones.foreL, bones.handL, cl, fwd, side, -1);
    }
  }

  /** How he stands: his hips over the leg that carries him (`on`: -1 left .. 1 right) and tilted by it, his spine
   *  curving back over them, his knees finding their own bend, both soles flat where they were planted. */
  private stand(on: number, breath: number) {
    const b = this.bones!, s = this.root.scale.x, up = THREE.Object3D.DEFAULT_UP;
    const hips = this.ik[0];
    b.hips.getWorldPosition(hips);
    hips.addScaledVector(this.right, STANCE.sway * on * s).addScaledVector(up, -(STANCE.drop + 0.0015 * breath) * s);
    b.hips.position.copy(b.hips.parent!.worldToLocal(hips));
    b.hips.updateWorldMatrix(false, true);
    // the hip that carries him rides up: a turn about his forward axis, a touch of twist with it
    this.turn(b.hips, this.forward, -STANCE.tilt * on);
    this.turn(b.hips, up, 0.05 * on);
    // the spine curves back the other way, so his shoulders tip toward the leg that carries him and his head stays level
    this.turn(b.waist, this.forward, STANCE.tilt * 0.75 * on);
    this.turn(b.back, this.forward, STANCE.tilt * 0.55 * on);
    this.turn(b.chest, this.forward, STANCE.tilt * 0.15 * on);
    this.turn(b.neck, this.forward, -STANCE.tilt * 0.45 * on);
    // breath: the chest opens and lifts a little
    this.turn(b.chest, this.right, 0.012 * breath);
    this.turn(b.neck, this.right, -0.008 * breath);
    for (const side of ["L", "R"] as const) {
      const f = side === "L" ? STANCE.footL : STANCE.footR, out = side === "L" ? f.out : -f.out;
      const thigh = side === "L" ? b.thighL : b.thighR, shin = side === "L" ? b.shinL : b.shinR, foot = side === "L" ? b.footL : b.footR;
      this.ik[3].set(f.x, this.flatFoot.y, f.z);
      this.root.localToWorld(this.ik[3]);
      this.elbow.copy(this.forward).applyAxisAngle(up, out); // the knee bends the way the foot points
      this.limb(thigh, shin, foot, 1, this.elbow);
      // the sole flat on the floor, turned out
      const world = this.root.getWorldQuaternion(new THREE.Quaternion()).multiply(new THREE.Quaternion().setFromAxisAngle(up, out)).multiply(this.flatFoot[side]);
      foot.parent!.getWorldQuaternion(this.q);
      foot.quaternion.copy(this.q.invert().multiply(world));
      foot.updateWorldMatrix(false, true);
    }
  }

  /** His hand to just in front of his eyes, a little to its own side, the elbow out and down like a man shading his
   *  face. `s` is 1 for his right arm, -1 for his left. */
  private shield(arm: THREE.Bone, fore: THREE.Bone, hand: THREE.Bone, w: number, fwd: THREE.Vector3, side: THREE.Vector3, s: number) {
    const T = this.ik[3], k = this.root.scale.x;
    this.bones!.head.getWorldPosition(T);
    T.addScaledVector(THREE.Object3D.DEFAULT_UP, 0.12 * k).addScaledVector(fwd, 0.17 * k).addScaledVector(side, 0.035 * s * k);
    this.elbow.copy(side).multiplyScalar(s).addScaledVector(THREE.Object3D.DEFAULT_UP, -0.8).addScaledVector(fwd, 0.2);
    this.limb(arm, fore, hand, w, this.elbow);
  }

  /** Two-bone reach: the end of the limb goes (by `w`) to `ik[3]` (world), its middle joint bending toward `pole`. */
  private limb(upper: THREE.Bone, lower: THREE.Bone, end: THREE.Bone, w: number, pole: THREE.Vector3) {
    const [S, E, H, T] = this.ik;
    upper.getWorldPosition(S); lower.getWorldPosition(E); end.getWorldPosition(H);
    T.lerp(H, 1 - w);
    const a = S.distanceTo(E), b = E.distanceTo(H);
    const dir = this.v.subVectors(T, S);
    const d = Math.min(a + b - 1e-3, Math.max(Math.abs(a - b) + 1e-3, dir.length()));
    dir.normalize();
    T.copy(S).addScaledVector(dir, d);
    // the joint: toward the pole, off the line from one end to the other. Part way there it eases over from where the
    // limb bends now
    const bend = new THREE.Vector3().subVectors(E, S);
    bend.addScaledVector(dir, -bend.dot(dir));
    if (bend.lengthSq() > 1e-8) bend.normalize();
    const to = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    to.lerp(bend, Math.max(0, 1 - 2 * w)).normalize();
    const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x));
    const mid = new THREE.Vector3().copy(S).addScaledVector(dir, x).addScaledVector(to, h);
    this.aim(upper, E.sub(S).normalize(), mid.sub(S).normalize());
    lower.getWorldPosition(E); end.getWorldPosition(H);
    this.aim(lower, H.sub(E).normalize(), T.sub(E).normalize());
  }

  /** Turns a bone (in the world) so its direction `from` points along `to`. */
  private aim(bone: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3) {
    if (!bone.parent) return;
    const qw = new THREE.Quaternion().setFromUnitVectors(from, to);
    bone.parent.getWorldQuaternion(this.q);
    const p = this.q.clone();
    // world rotation qw about the joint = parent^-1 * qw * parent, in front of the local rotation
    bone.quaternion.premultiply(p.invert().multiply(qw).multiply(this.q));
    bone.updateWorldMatrix(false, true);
  }

  private moved() {
    const b = this.bones!;
    return [b.waist, b.back, b.chest, b.neck, b.head, b.armL, b.armR, b.foreL, b.foreR, b.hips, b.thighL, b.thighR, b.shinL, b.shinR, b.footL, b.footR, b.handL];
  }

  /** Turns a bone by `angle` about a world axis through its joint. */
  private turn(bone: THREE.Object3D, axis: THREE.Vector3, angle: number) {
    if (!angle || !bone.parent) return;
    bone.parent.getWorldQuaternion(this.q);
    this.v.copy(axis).applyQuaternion(this.q.invert());
    bone.quaternion.premultiply(this.q.setFromAxisAngle(this.v, angle));
    bone.updateWorldMatrix(false, true);
  }
}

/** A dark, see-through copy of him pressed flat onto the floor along the light. Each pixel of it is darkened once,
 *  however many layers of him (coat over legs over arms) land there: the stencil keeps count. */
/** Presses points flat onto the floor (y = h) along the light: x' = x - lx/ly (y - h), y' = h, z' = z - lz/ly (y - h). */
function flatten(out: THREE.Matrix4, light: THREE.Vector3) {
  const d = light.clone().normalize(), h = 0.003;
  return out.set(
    1, -d.x / d.y, 0, (d.x / d.y) * h,
    0, 0, 0, h,
    0, -d.z / d.y, 1, (d.z / d.y) * h,
    0, 0, 0, 1,
  );
}

function shadowOf(light: THREE.Vector3, flat: THREE.Matrix4): THREE.MeshBasicMaterial {
  flatten(flat, light);
  const m = new THREE.MeshBasicMaterial({
    color: "#00030f", transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
  });
  m.onBeforeCompile = (s) => {
    s.uniforms.uFlat = { value: flat };
    s.vertexShader = "uniform mat4 uFlat;\n" + s.vertexShader.replace("#include <project_vertex>", /* glsl */ `
      vec4 mvPosition = viewMatrix * (uFlat * (modelMatrix * vec4(transformed, 1.0)));
      gl_Position = projectionMatrix * mvPosition;`);
  };
  return m;
}
