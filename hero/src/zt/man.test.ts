import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { CLIP, GLANCE_PERIOD, Man, SHIFT_PERIOD, STRIDE, glance, weightOn, type Drive } from "./man.ts";

const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `expected ${a} to be within ${eps} of ${b}`);
const LIGHT = new THREE.Vector3(-0.55, -1, 0.42);
/** Long enough for his upper body to catch up with his head, and a whole number of breaths (the idle clip is 2.5 s,
 *  played at 0.85), so the clip is back where it was. */
const SETTLE = (4 * 2.5) / 0.85;

function load(): Promise<GLTF> {
  const b = readFileSync(new URL("../../../hero-assets/man.glb", import.meta.url));
  return new Promise((ok, fail) => new GLTFLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), "", ok, fail));
}

async function dressed() {
  const g = await load();
  const man = new Man(null, LIGHT);
  man.dress(g.scene, g.animations);
  const bone = (n: string) => g.scene.getObjectByName(n)!;
  const at = (n: string) => { man.group.updateMatrixWorld(true); return bone(n).getWorldPosition(new THREE.Vector3()); };
  const drive = (d: Partial<Drive>) => man.update({ dist: 0, walk: 0, reach: 0, look: 0, lift: 0, dt: 0, ...d });
  return { g, man, bone, at, drive };
}

test("the model is one dressed, skinned mesh with the three clips", async () => {
  const g = await load();
  const meshes: THREE.SkinnedMesh[] = [];
  g.scene.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh); });
  assert.equal(meshes.length, 1, "one mesh: one draw call for him, one for his shadow");
  // the bare body has 8547 vertices; the coat, collar, hair, ears and nose come on top of it
  assert.ok(meshes[0].geometry.attributes.position.count > 12000);
  for (const name of Object.values(CLIP)) assert.ok(g.animations.some((a) => a.name === name), `clip ${name}`);
});

test("his walk is played by the distance he moves, so the planted foot stays put", async () => {
  const { man, at, drive } = await dressed();
  assert.ok(man.ready);
  // walking straight ahead (+z): through the first third of a cycle the left foot is on the floor
  const zs: number[] = [];
  for (let d = 0.02; d <= 0.34; d += 0.04) {
    man.root.position.set(0, 0, d);
    drive({ dist: d, walk: 1 });
    zs.push(at("DEF-footL").z);
  }
  const slide = Math.max(...zs) - Math.min(...zs);
  assert.ok(slide < 0.03, `the planted foot slid ${slide.toFixed(3)} m over 0.32 m walked (stride ${STRIDE})`);
  // and the other foot swings through
  man.root.position.set(0, 0, 0.02); drive({ dist: 0.02, walk: 1 });
  const r0 = at("DEF-footR").z;
  man.root.position.set(0, 0, 0.34); drive({ dist: 0.34, walk: 1 });
  assert.ok(at("DEF-footR").z - r0 > 0.45, "the swinging foot moves on");
});

test("standing, his right arm hangs at his side and his left hand is in his coat pocket", async () => {
  const { at, drive } = await dressed();
  for (const time of [4, 14, 20, 25]) {
    drive({ time });
    const r = at("DEF-handR"), arm = at("DEF-upper_armR"), l = at("DEF-handL"), hips = at("DEF-hips");
    assert.ok(r.y < 1.0 && r.y > 0.7, `right hand at ${r.y.toFixed(2)} m`);
    assert.ok(Math.abs(r.x - arm.x) < 0.2 && Math.abs(r.z - arm.z) < 0.18, "it hangs, not held forward");
    // the pocket: at the side of the hip, the fingers lower and further in than the wrist
    assert.ok(l.y > 0.85 && l.y < 1.02 && l.x - hips.x > 0.05 && l.x - hips.x < 0.2 && Math.abs(l.z) < 0.1, `left hand at ${l.toArray().map((v) => v.toFixed(2))}`);
    const tip = at("DEF-f_middle03L");
    assert.ok(tip.y < l.y - 0.1 && tip.x < l.x, "it points down into the pocket");
  }
});

test("his hands are relaxed, not fists", async () => {
  const { at, drive } = await dressed();
  drive({ time: 4 });
  const wrist = at("DEF-handR"), knuckle = at("DEF-f_middle01R"), tip = at("DEF-f_middle03R");
  assert.ok(tip.distanceTo(wrist) > knuckle.distanceTo(wrist) + 0.03, "his fingertips are curled back to his palm");
});

test("he stands on both feet, planted and flat, while his weight goes slowly from one leg to the other", async () => {
  const { at, drive, bone, man } = await dressed();
  drive({ time: 0 });
  const L = at("DEF-footL"), R = at("DEF-footR"), toe = at("DEF-toeL").y;
  assert.ok(Math.abs(L.y - R.y) < 0.004 && L.y < 0.13, "both on the floor");
  assert.ok(Math.abs(L.z - R.z) < 0.12 && L.x - R.x > 0.18 && L.x - R.x < 0.36, "side by side, not in a fighter's stance");
  let left = 0, right = 0, last = at("DEF-hips").x;
  for (let t = 0.1; t < SHIFT_PERIOD; t += 0.1) {
    drive({ time: t, dt: 0.1 });
    assert.ok(at("DEF-footL").distanceTo(L) < 0.006 && at("DEF-footR").distanceTo(R) < 0.006, `a foot slides at ${t.toFixed(1)} s`);
    assert.ok(Math.abs(at("DEF-toeL").y - toe) < 0.004, `a sole tips at ${t.toFixed(1)} s`);
    const hips = at("DEF-hips").x;
    assert.ok(Math.abs(hips - last) < 0.008, `his hips jerk at ${t.toFixed(1)} s`);
    last = hips;
    if (weightOn(t) > 0.65) { right++; assert.ok(hips < -0.02, "his hips are over his right leg"); }
    if (weightOn(t) < -0.65) { left++; assert.ok(hips > 0.015, "his hips are over his left leg"); }
    // his head stays over his feet, whichever leg carries him
    const head = at("DEF-head").x;
    assert.ok(head > R.x && head < L.x, `he leans out over his foot at ${t.toFixed(1)} s`);
    // knees never locked straight back or buckled
    for (const s of ["L", "R"]) {
      const a = at(`DEF-thigh${s}`), b = at(`DEF-shin${s}`), c = at(`DEF-foot${s}`), bend = b.clone().sub(a).angleTo(c.clone().sub(b));
      assert.ok(bend < 0.75, `${s} knee bent ${bend.toFixed(2)}`);
    }
  }
  assert.ok(left > 40 && right > 40, `left ${left}, right ${right}`);
  assert.ok(bone("DEF-hips") && man.ready);
});

test("reaching, his left hand goes up and out toward the screen", async () => {
  const { at, drive } = await dressed();
  drive({ reach: 1 });
  const hand = at("DEF-handL");
  assert.ok(hand.y > 1.15 && hand.z > 0.3, `left hand at ${hand.toArray().map((v) => v.toFixed(2))}`);
  assert.ok(at("DEF-handR").y < 1.0, "the right one stays down");
});

test("his head turns left and right, and up, on top of the clip", async () => {
  const { bone, drive, man } = await dressed();
  const facing = () => {
    man.group.updateMatrixWorld(true);
    return new THREE.Vector3(0, 0, 1).applyQuaternion(bone("DEF-head").getWorldQuaternion(new THREE.Quaternion()));
  };
  drive({});
  const q0 = bone("DEF-head").getWorldQuaternion(new THREE.Quaternion()).invert();
  const turned = (d: Partial<Drive>) => {
    drive(d);
    man.group.updateMatrixWorld(true);
    // the change of the head's turn against looking straight ahead, applied to straight ahead
    const q = bone("DEF-head").getWorldQuaternion(new THREE.Quaternion()).multiply(q0);
    return new THREE.Vector3(0, 0, 1).applyQuaternion(q);
  };
  // given time, the whole of him turns the full amount: head and neck at once, the upper body a moment later
  const left = turned({ look: 0.8, dt: SETTLE });
  assert.ok(Math.abs(Math.atan2(left.x, left.z) - 0.8) < 0.06, `turned ${Math.atan2(left.x, left.z).toFixed(2)} to his left`);
  const right = turned({ look: -0.8, dt: SETTLE });
  assert.ok(Math.abs(Math.atan2(right.x, right.z) + 0.8) < 0.06, "and to his right");
  const up = turned({ lift: 0.3, dt: SETTLE });
  assert.ok(Math.abs(Math.asin(up.y) - 0.3) < 0.05, `looks up ${Math.asin(up.y).toFixed(2)}`);
  // held for many frames, the turn stays the same (it does not pile up while the clip stands still)
  const once = turned({ look: 0.5 });
  for (let i = 0; i < 30; i++) drive({ look: 0.5 });
  const after = turned({ look: 0.5 });
  assert.ok(once.distanceTo(after) < 1e-6, "the turn does not pile up");
  // turned the same way when he faces elsewhere on the floor
  man.root.rotation.y = 2;
  drive({});
  const base = facing();
  drive({ look: 0.5, dt: SETTLE });
  const now = facing();
  assert.ok(Math.abs(Math.atan2(now.x, now.z) - Math.atan2(base.x, base.z) - 0.5) < 0.06);
});

test("he glances round now and then, at the pace of a man with time, and mostly looks ahead at the screen", () => {
  let maxL = 0, maxR = 0, ahead = 0, last = glance(0), speed = 0;
  for (let t = 0.01; t < GLANCE_PERIOD; t += 0.01) {
    const g = glance(t), v = (g - last) / 0.01;
    assert.ok(Math.abs(v) < 1.6, `his head whips round at ${t.toFixed(2)}: ${v.toFixed(2)} rad/s`);
    assert.ok(Math.abs(v - speed) < 0.12, `his head jerks at ${t.toFixed(2)}`);
    if (Math.abs(g) < 0.02) ahead += 0.01;
    maxL = Math.max(maxL, g); maxR = Math.min(maxR, g);
    last = g; speed = v;
  }
  assert.ok(maxL > 1.2 && maxR < -0.6, "to both sides, and once round over his shoulder");
  assert.ok(ahead / GLANCE_PERIOD > 0.4, `looks ahead ${((100 * ahead) / GLANCE_PERIOD).toFixed(0)}% of the time`);
  near(glance(8.3 + GLANCE_PERIOD), glance(8.3));
});

test("his shoulders follow his head a moment later and a little less, then catch up", async () => {
  const { bone, drive, man } = await dressed();
  const yawOf = (n: string) => {
    man.group.updateMatrixWorld(true);
    const f = new THREE.Vector3(0, 0, 1).applyQuaternion(bone(n).getWorldQuaternion(new THREE.Quaternion()));
    return Math.atan2(f.x, f.z);
  };
  drive({ dt: SETTLE });
  const head0 = yawOf("DEF-head"), chest0 = yawOf("DEF-spine003");
  // a tenth of a second into a turn: the head is well on its way, the chest has barely moved
  drive({ look: 0.8, dt: 0.1 });
  const head1 = yawOf("DEF-head") - head0, chest1 = yawOf("DEF-spine003") - chest0;
  assert.ok(head1 > 0.45, `head ${head1.toFixed(2)}`);
  assert.ok(chest1 > 0 && chest1 < 0.12, `chest ${chest1.toFixed(3)}`);
  // then it swings after the head without a jolt, never past its share: a little under half the way
  let last = chest1;
  for (let i = 0; i < 60; i++) {
    drive({ look: 0.8, dt: 1 / 30 });
    const c = yawOf("DEF-spine003") - chest0;
    assert.ok(c > last - 1e-4 && c - last < 0.03, `chest from ${last.toFixed(3)} to ${c.toFixed(3)} in one frame`);
    last = c;
  }
  assert.ok(last > 0.3 && last < 0.38, `chest ${last.toFixed(2)}`);
});

test("he shades his face from the flash with one hand, and lowers it again", async () => {
  const { at, drive } = await dressed();
  for (const [key, hand, other] of [["coverR", "DEF-handR", "DEF-handL"], ["coverL", "DEF-handL", "DEF-handR"]] as const) {
    drive({ [key]: 1, look: 0.5, dt: 1 / 30 });
    const h = at(hand), head = at("DEF-head");
    // in front of his face, at eye height, close to it
    assert.ok(h.y > head.y + 0.03 && h.y < head.y + 0.25, `${hand} at height ${h.y.toFixed(2)} (head ${head.y.toFixed(2)})`);
    assert.ok(h.distanceTo(head) < 0.3, `${hand} ${h.distanceTo(head).toFixed(2)} m from his head`);
    assert.ok(at(other).y < 1.05, "the other hand stays down");
    drive({ dt: 1 / 30 });
    assert.ok(at(hand).y < 1.05, "and down again after");
  }
  // on the way up it never swings far: no more than a hand's width between two frames of a one second lift
  let last = at("DEF-handR");
  for (let i = 1; i <= 60; i++) {
    drive({ coverR: i / 60, dt: 1 / 60 });
    const now = at("DEF-handR");
    assert.ok(now.distanceTo(last) < 0.08, `the hand jumps ${now.distanceTo(last).toFixed(2)} m at ${i}`);
    last = now;
  }
});
