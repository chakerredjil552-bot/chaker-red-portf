/*
 * The camera for every point of the scroll: one crane. It always hangs off the man, at a distance, an angle round him
 * and an angle over him, so it can go from straight overhead to low behind his back without ever flipping or stopping:
 *
 *   down the well   it spirals and drifts off the axis, the lens opening as it falls
 *   the landing     it swings round his side, low and close, and settles behind him
 *   the room        every video has its own shot: a little to one side, nearer, lower, higher
 *   the way out     it pulls back, lifts and spirals up out of the well
 *
 * The way down and the way out are each one smooth curve through a few key positions. The speed never drops to
 * nothing between them, so the move reads as one shot.
 */

import { clamp01, lerp, marks, smoother, type Plan, type Stage } from "./plan.ts";
import { WALL, WALL_TOP } from "./wall.ts";

export type V3 = [number, number, number];
/** Where the camera is and how it is turned: yaw round the vertical, pitch up (+) or down, roll; radians. */
export interface Shot { pos: V3; yaw: number; pitch: number; roll: number; fov: number }

/** The crane: the camera hangs `dist` metres from the point `fy` metres up the man's axis, `az` round him and `el`
 *  over him, looking at that point, then tilted, panned and rolled a little for the framing. */
export interface Rig {
  dist: number;
  az: number;
  el: number;
  fy: number;
  tilt: number;
  pan: number;
  roll: number;
  fov: number; // vertical, degrees
}

const DEG = Math.PI / 180;

export const rotY = (v: V3, phi: number): V3 => {
  const c = Math.cos(phi), s = Math.sin(phi);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
};

/** Field of view, vertical, in degrees. */
export const fovFor = (room: boolean, aspect: number): number => (room ? (aspect < 1 ? 66 : 50) : 60);

/** Camera height that shows the top rim of the well at `fill` times the smaller half of the screen. */
export function topHeight(aspect: number, fill: number): number {
  const half = Math.tan((fovFor(false, aspect) / 2) * DEG) * Math.min(1, aspect);
  return WALL_TOP + WALL.radius / (fill * half);
}

/** The way the room looks. */
export const ROOM_YAW = Math.PI / 3;
/** The camera turns this far round him from the top of the page to the room: about half on the way down the well, the
 *  rest swinging round his side as it lands. */
export const SWING = 150 * DEG;

/** Where the man stands, in the room's own frame (before it is turned by ROOM_YAW). He is drawn a little taller than
 *  the model, and this is the top of his head. */
export const MAN_AT: V3 = [0, 0, 0.4];
export const MAN_SCALE = 1.35;
export const HEAD_TOP = 1.86 * MAN_SCALE;
const SPOT: V3 = rotY(MAN_AT, ROOM_YAW);
/** The height where the bottom of the room picture cuts him (mid-shin). */
export const SHIN_CUT = 0.42;
/** On an upright phone he stands whole, his feet this far up the picture: the words go under him. */
export const PHONE_FEET = 0.29;
/** The gap between the top of his head and the screen's bottom edge, metres (seen from the camera, at his depth). */
export const HEAD_GAP = 0.1;
/** The big screen hangs beyond him (z in the room's frame): he stands before it and looks up at it. */
export const SCREEN_Z = -4.2;

/** One video's camera setup in the room, against the plain shot from straight behind him. */
interface Setup { side: number; near: number; high: number; roll: number }
/** The setups the videos take turns with. The first is the plain one: that is where the landing ends. */
export const SETUPS: readonly Setup[] = [
  { side: 0, near: 0, high: 0, roll: 0 },
  { side: 10, near: 0.55, high: -0.4, roll: -0.9 },
  { side: -9, near: 0.1, high: 0.5, roll: 0.7 },
  { side: 5, near: 0.95, high: -0.2, roll: 0 },
  { side: -12, near: 0.35, high: -0.45, roll: 1 },
  { side: 7, near: -0.45, high: 0.8, roll: -0.5 },
];

const EYE = 1.7;

/** The crane for a setup. */
function roomRig(setup: Setup, aspect: number): Rig {
  const tall = aspect < 1, k = tall ? 0.6 : 1;
  const dist = (tall ? 8 : 6) - setup.near * (tall ? 0.5 : 1);
  const side = setup.side * k * DEG, fov = fovFor(true, aspect), half = (fov / 2) * DEG;
  const el = Math.asin((setup.high * k) / dist);
  const cy = EYE + setup.high * k, flat = dist * Math.cos(el);
  // tilted so the bottom of the picture cuts him at the shins; on a phone so his feet stand at PHONE_FEET
  const pitch = tall
    ? Math.atan2(-cy, flat) - Math.atan((2 * PHONE_FEET - 1) * Math.tan(half))
    : Math.atan2(SHIN_CUT - cy, flat) + half;
  // from the side the screen slides off his axis: panned most of the way toward it, he and it share the picture
  const off = MAN_AT[2] - SCREEN_Z;
  const pan = -0.7 * Math.atan2(off * Math.sin(side), flat + off * Math.cos(side));
  return { dist, az: ROOM_YAW + side, el, fy: EYE, tilt: pitch + el, pan, roll: setup.roll * k * DEG, fov };
}

const CHANNELS = ["dist", "az", "el", "fy", "tilt", "pan", "roll", "fov"] as const;
const mixRig = (a: Rig, b: Rig, t: number): Rig => {
  const out = { ...a };
  for (const c of CHANNELS) out[c] = lerp(a[c], b[c], t);
  return out;
};

export function shotOf(r: Rig): Shot {
  const h = r.dist * Math.cos(r.el);
  return {
    pos: [SPOT[0] + Math.sin(r.az) * h, r.fy + r.dist * Math.sin(r.el), SPOT[2] + Math.cos(r.az) * h],
    yaw: r.az + r.pan, pitch: r.tilt - r.el, roll: r.roll, fov: r.fov,
  };
}

/** A smooth curve through key values: it never overshoots a key, and its slope never jumps (Fritsch-Carlson). It
 *  starts and ends at rest. */
export function curve(xs: readonly number[], ys: readonly number[], x: number): number {
  const n = xs.length;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[n - 1]) return ys[n - 1];
  let i = 0;
  while (i < n - 2 && xs[i + 1] <= x) i++;
  const step = (k: number) => xs[k + 1] - xs[k];
  const slope = (k: number) => (ys[k + 1] - ys[k]) / step(k);
  const tangent = (k: number) => {
    if (k === 0 || k === n - 1) return 0;
    const a = slope(k - 1), b = slope(k);
    if (a * b <= 0) return 0;
    const w1 = 2 * step(k) + step(k - 1), w2 = step(k) + 2 * step(k - 1);
    return (w1 + w2) / (w1 / a + w2 / b);
  };
  const h = step(i), t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * tangent(i)
    + (3 * t2 - 2 * t3) * ys[i + 1] + (t3 - t2) * h * tangent(i + 1);
}

type Key = [at: number, rig: Rig];
const along = (keys: Key[], x: number): Rig => {
  const xs = keys.map((k) => k[0]), out = { ...keys[0][1] };
  for (const c of CHANNELS) out[c] = curve(xs, keys.map((k) => k[1][c]), x);
  return out;
};

const rig = (dist: number, az: number, el: number, fy: number, fov: number, more: Partial<Rig> = {}): Rig =>
  ({ dist, az, el: el * DEG, fy, tilt: 0, pan: 0, roll: 0, fov, ...more });

/** From the top of the page to the first video. */
function wayDown(plan: Plan, aspect: number): Key[] {
  const m = marks(plan), tall = aspect < 1;
  const top = topHeight(aspect, tall ? 1.6 : 1.35), from = ROOM_YAW - SWING;
  const room = roomRig(SETUPS[0], aspect);
  return [
    [0, rig(top, from, 90, 0, 60)],
    [m.descent, rig(top - 6, from + 9 * DEG, 88, 0, 61)],
    [m.descent + plan.descent * 0.5, rig(23, from + 36 * DEG, 83, 0, 67)],
    [m.land, rig(12.5, from + 66 * DEG, 68, 0.2, 63)],
    // round his side, coming low
    [m.land + plan.land * 0.4, rig(tall ? 8.6 : 7.4, from + 102 * DEG, 33, 0.9, tall ? 64 : 54, { roll: -1.5 * DEG })],
    // close behind his shoulder
    [m.land + plan.land * 0.7, rig(tall ? 7 : 5, from + 130 * DEG, 11, 1.45, tall ? 66 : 50, { roll: -2.5 * DEG, tilt: room.tilt * 0.45 })],
    [m.room, room],
  ];
}

/** From the last video out of the well. `s0` is where it starts. */
function wayOut(plan: Plan, aspect: number): Key[] {
  const m = marks(plan), tall = aspect < 1;
  const room = roomRig(SETUPS[(plan.count - 1) % SETUPS.length], aspect), az = room.az;
  const x = (t: number) => m.exit + plan.exit * t;
  const over = topHeight(aspect, tall ? 1.45 : 1.5); // where it leaves the well behind
  return [
    [m.exit, room],
    [x(0.2), rig(tall ? 8.4 : 7.6, az + 14 * DEG, 14, 1.5, tall ? 66 : 53, { tilt: room.tilt * 0.55, pan: room.pan * 0.5 })],
    [x(0.42), rig(11.5, az + 36 * DEG, 50, 0.7, 59)],
    // the climb: it gathers way, runs evenly and is already slowing as the last words come up
    [x(0.64), rig(over * (tall ? 0.45 : 0.52), az + 58 * DEG, tall ? 77 : 74, 0.2, 62)],
    [x(0.84), rig(over * (tall ? 0.76 : 0.8), az + 76 * DEG, 83, 0, 61)],
    [m.end, rig(over, az + 91 * DEG, 87, 0, 60)],
    [m.total, rig(topHeight(aspect, tall ? 0.95 : 0.8), az + 108 * DEG, 90, 0, 60)],
  ];
}

/** The camera in the room at a continuous position among the videos: it rests on each video's own setup and moves to
 *  the next between them. */
export function roomShot(room: number, aspect: number): Shot {
  const k = Math.floor(room), t = smoother((room - k - 0.12) / 0.76);
  const a = roomRig(SETUPS[k % SETUPS.length], aspect);
  if (t <= 0) return shotOf(a);
  const r = mixRig(a, roomRig(SETUPS[(k + 1) % SETUPS.length], aspect), t);
  // it draws back a little and comes in again, like an operator finding the next frame
  const arc = Math.sin(Math.PI * t);
  r.dist += (aspect < 1 ? 0.12 : 0.6) * arc; // a phone's shot starts close to the wall behind it
  r.el += 1.6 * DEG * arc;
  r.tilt += 1.1 * DEG * arc;
  return shotOf(r);
}

const memo = new Map<string, { down: Key[]; out: Key[] }>();
function rails(plan: Plan, aspect: number) {
  const id = `${plan.count}:${aspect.toFixed(4)}`;
  let r = memo.get(id);
  if (!r) {
    if (memo.size > 8) memo.clear();
    memo.set(id, (r = { down: wayDown(plan, aspect), out: wayOut(plan, aspect) }));
  }
  return r;
}

/** The camera at a stage of the scroll; `s` is the scroll itself, in viewport heights. */
export function shotAt(stage: Stage, plan: Plan, aspect: number, s: number): Shot {
  if (stage.name === "room") return roomShot(stage.room, aspect);
  const r = rails(plan, aspect);
  return shotOf(along(stage.name === "exit" || stage.name === "end" ? r.out : r.down, s));
}

/** Where a point lands in the picture: -1..1 across and up. */
export function project(p: V3, shot: Shot, aspect: number): [number, number] {
  // turned back by yaw, then pitch, then roll (the camera turns YXZ)
  const [x, y1, z1] = rotY([p[0] - shot.pos[0], p[1] - shot.pos[1], p[2] - shot.pos[2]], -shot.yaw);
  const cp = Math.cos(shot.pitch), sp = Math.sin(shot.pitch), cr = Math.cos(shot.roll), sr = Math.sin(shot.roll);
  const y = y1 * cp + z1 * sp, z = -y1 * sp + z1 * cp;
  const half = Math.tan((shot.fov / 2) * DEG) * Math.max(1e-3, -z);
  return [(x * cr + y * sr) / (half * aspect), (-x * sr + y * cr) / half];
}

/** How much of the picture the big screen may take: under the top bar, clear of the list on the right. */
const FRAME = { wide: { top: 0.86, left: -0.62, right: 0.66 }, tall: { top: 0.8, left: -0.92, right: 0.92 } };

/** What the big screen faces: a point between the plain shot from behind him and the camera. From the side it has a
 *  side, like a real screen, but it stays easy to watch. */
export function screenFaces(shot: Shot, aspect: number): V3 {
  const a = roomShot(0, aspect).pos;
  return [lerp(a[0], shot.pos[0], 0.6), lerp(a[1], shot.pos[1], 0.6), lerp(a[2], shot.pos[2], 0.6)];
}

/** The four corners of the big screen: bottom left, bottom right, top left, top right. */
export function screenCorners(shot: Shot, aspect: number, y: number, w: number, h: number): [V3, V3, V3, V3] {
  const eye = screenFaces(shot, aspect), c = rotY([0, y, SCREEN_Z], ROOM_YAW);
  const d: V3 = [eye[0] - c[0], eye[1] - c[1], eye[2] - c[2]], flat = Math.hypot(d[0], d[2]), len = Math.hypot(flat, d[1]);
  const rx = d[2] / flat, rz = -d[0] / flat;                                   // its right hand
  const ux = (-d[0] * d[1]) / (flat * len), uy = flat / len, uz = (-d[2] * d[1]) / (flat * len); // its up
  const at = (i: number, j: number): V3 => [
    c[0] + (rx * w * i + ux * h * j) / 2, c[1] + (uy * h * j) / 2, c[2] + (rz * w * i + uz * h * j) / 2,
  ];
  return [at(-1, -1), at(1, -1), at(-1, 1), at(1, 1)];
}

/** The big screen in the room's own frame, for a picture of shape `ratio` seen from `shot`: its centre's height, its
 *  distance (z) and its size. As big as fits: its bottom edge just clear of his head (he never covers it), its top
 *  under the top bar, and clear of the words at the sides, also when the shot sees it from an angle. */
export function frontScreen(shot: Shot, aspect: number, ratio: number): { y: number; z: number; w: number; h: number } {
  const box = aspect < 1 ? FRAME.tall : FRAME.wide;
  const [cx, , cz] = rotY(shot.pos, -ROOM_YAW), far = Math.hypot(cx, cz - SCREEN_Z);
  const metre = far * Math.tan((shot.fov / 2) * DEG); // half the picture's height, at the screen
  const head = project([SPOT[0], HEAD_TOP + HEAD_GAP, SPOT[2]], shot, aspect);
  let h = Math.max(0.5, (box.top - head[1]) * metre), y = shot.pos[1] + h / 2;
  for (let i = 0; i < 7; i++) {
    const [bl, br, tl, tr] = screenCorners(shot, aspect, y, h * ratio, h).map((p) => project(p, shot, aspect));
    // the bottom edge right over his head
    const edge = lerp(bl[1], br[1], clamp01((head[0] - bl[0]) / Math.max(1e-3, br[0] - bl[0])));
    const lift = head[1] - edge;
    // how much of the room it has it takes up, in height and to either side
    const mid = (bl[0] + br[0] + tl[0] + tr[0]) / 4;
    const over = Math.max(
      (Math.max(tl[1], tr[1]) - edge) / Math.max(0.05, box.top - head[1]),
      (mid - Math.min(bl[0], tl[0])) / Math.max(0.05, mid - box.left),
      (Math.max(br[0], tr[0]) - mid) / Math.max(0.05, box.right - mid),
    );
    const next = Math.max(0.5, h / over);
    y += lift * metre + (next - h) / 2;
    h = next;
  }
  return { y, z: SCREEN_Z, w: h * ratio, h };
}

/** 0..1: how far the camera is down in the room, for the things that only matter there. */
export const inRoom = (stage: Stage): number =>
  stage.name === "room" ? 1 : stage.name === "land" ? smoother((stage.t - 0.55) / 0.4)
    : stage.name === "exit" ? 1 - smoother(clamp01(stage.t / 0.35)) : 0;
