import { test } from "node:test";
import assert from "node:assert/strict";
import { marks, planFor, settleOn, snapPoints, stageAt, stopOf, strokeOf } from "./plan.ts";
import { WALL, WALL_TOP, WIDE_PANEL, layout, angleGap, cellFor, nearestSlot, rowDir, rowTurn, rowY, slotAngle, slotPose } from "./wall.ts";
import { HEAD_TOP, MAN_AT, ROOM_YAW, SETUPS, SWING, curve, frontScreen, project, roomShot, rotY, screenCorners, shotAt, topHeight, type Shot, type V3 } from "./cam.ts";
import { SPOT, markAt } from "./choreo.ts";
import { WANDER, scatter } from "./dust.ts";

const near = (a: number, b: number, eps = 1e-6, msg?: string) =>
  assert.ok(Math.abs(a - b) <= eps, msg ?? `expected ${a} to be within ${eps} of ${b}`);
const plan = planFor(19);

test("the stages follow each other in order and cover the whole scroll", () => {
  const m = marks(plan);
  const order = ["intro", "descent", "land", "room", "exit", "end"];
  let last = 0;
  for (let s = 0; s <= m.total; s += 0.01) {
    const i = order.indexOf(stageAt(plan, s).name);
    assert.ok(i >= last, `went back to ${order[i]} at ${s}`);
    last = i;
  }
  assert.equal(stageAt(plan, m.total).name, "end");
  assert.equal(stageAt(plan, m.total).t, 1);
});

test("in the room every video gets its own stop, in order", () => {
  for (let k = 0; k < plan.count; k++) {
    const st = stageAt(plan, stopOf(plan, k));
    assert.equal(st.name, "room");
    assert.equal(st.active, k);
    near(st.room, k, 1e-9);
  }
  const snaps = snapPoints(plan);
  assert.equal(snaps.length, plan.count);
  near(snaps[0], marks(plan).room);
  near(snaps[plan.count - 1], stopOf(plan, plan.count - 1));
  // one swipe before the first video or after the last leads out of the room, where the page scrolls freely
  assert.ok(marks(plan).room - plan.per < marks(plan).room - 0.4 && snaps[plan.count - 1] + plan.per > marks(plan).exit);
  for (let i = 1; i < snaps.length; i++) assert.ok(snaps[i] > snaps[i - 1]);
});

test("a wheel's nudge moves on to the next video, never back to the same one or past one", () => {
  const at = (k: number) => stopOf(plan, k), per = plan.per, last = plan.count - 1;
  assert.equal(settleOn(plan, at(3) + 0.15 * per, 3), 4);
  assert.equal(settleOn(plan, at(3) - 0.15 * per, 3), 2);
  assert.equal(settleOn(plan, at(3) + 0.05 * per, 3), 3, "a tremble stays");
  assert.equal(settleOn(plan, at(4) + 0.05 * per, 3), 4);
  assert.equal(settleOn(plan, at(9), 3), 9, "a jump lands where it was sent");
  assert.equal(settleOn(plan, at(0) + 0.3 * per, null), 0, "coming in, the first video is not skipped");
  assert.equal(settleOn(plan, at(0) - 0.2 * per, 0), -1, "going back up is free");
  assert.equal(settleOn(plan, at(last) + 0.3 * per, last), -1, "and so is the way out");
  assert.equal(settleOn(plan, 1, null), -1);
});

test("a swipe is one video, short or long; a tap or a tremble is none", () => {
  for (const [d, ms] of [[60, 400], [22, 60], [160, 90], [560, 60], [800, 900]]) { assert.equal(strokeOf(d, ms), 1); assert.equal(strokeOf(-d, ms), -1); }
  for (const [d, ms] of [[0, 80], [9, 20], [30, 600], [38, 700]]) assert.equal(strokeOf(d, ms), 0);
});

test("one video works too", () => {
  const one = planFor(1);
  assert.equal(stageAt(one, stopOf(one, 0)).active, 0);
  assert.equal(stageAt(one, stopOf(one, 5)).active, 0);
});

test("rows: the wall rises from the floor, row above row, neighbours turn opposite ways", () => {
  near(rowY(0) - WALL.panelH / 2, WALL.floorGap);
  for (let r = 1; r < WALL.rows; r++) near(rowY(r) - rowY(r - 1), WALL.panelH + WALL.rowGap);
  near(WALL_TOP, rowY(WALL.rows - 1) + WALL.panelH / 2);
  for (let r = 1; r < WALL.rows; r++) assert.equal(rowDir(r), -rowDir(r - 1));
  const a = rowTurn(2, 1, 0) - rowTurn(2, 0, 0), b = rowTurn(3, 1, 0) - rowTurn(3, 0, 0);
  assert.ok(a * b < 0, "scrolling turns neighbouring rows opposite ways");
});

test("panels sit on the wall and face the axis", () => {
  for (const turn of [0, 37, -400]) for (let c = 0; c < WALL.cols; c += 5) {
    const p = slotPose(3, c, turn);
    near(Math.hypot(p.x, p.z), WALL.radius, 1e-9);
    // the plane's normal (+z turned by yaw) points back at the axis
    const n = [Math.sin(p.yaw), Math.cos(p.yaw)];
    near(n[0] * -p.x + n[1] * -p.z, WALL.radius, 1e-9);
  }
  // they fit round the ring without overlapping
  assert.ok((2 * Math.PI * WALL.radius) / WALL.cols > WALL.panelW);
});

test("the panel nearest a direction is found whatever the turn", () => {
  for (const turn of [0, 10, 200, -75.5]) for (const dir of [0, 1, Math.PI, 5]) {
    const c = nearestSlot(turn, dir);
    assert.ok(angleGap(slotAngle(c, turn), dir) <= Math.PI / WALL.cols + 1e-9);
  }
  const cells = new Set<number>();
  for (let c = 0; c < 10; c++) cells.add(cellFor(0, c, 55));
  assert.equal(cells.size, 10, "neighbours show different pictures");
});

const at = (s: number, aspect: number): Shot => shotAt(stageAt(plan, s), plan, aspect, s);
const move = (a: Shot, b: Shot) => Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1], a.pos[2] - b.pos[2]);
/** The way the camera looks. */
const view = (sh: Shot): V3 => [-Math.sin(sh.yaw) * Math.cos(sh.pitch), Math.sin(sh.pitch), -Math.cos(sh.yaw) * Math.cos(sh.pitch)];
const ASPECTS = [21 / 9, 16 / 9, 4 / 3, 0.75, 390 / 664, 0.46];

for (const aspect of [16 / 9, 390 / 664]) {
  test(`the camera moves in one piece: no jump, no stop, no jolt on the way down or out (aspect ${aspect.toFixed(2)})`, () => {
    const m = marks(plan), h = 0.01;
    let prev = at(0, aspect), v0 = 0;
    for (let s = h; s <= m.total; s += h) {
      const cur = at(s, aspect), v = move(prev, cur) / h; // metres per screen of scroll
      assert.ok(move(prev, cur) < 0.5, `jump of ${move(prev, cur).toFixed(2)} m at ${s.toFixed(2)}`);
      assert.ok(Math.abs(cur.yaw - prev.yaw) < 0.06 && Math.abs(cur.pitch - prev.pitch) < 0.06, `it whips round at ${s.toFixed(2)}`);
      assert.ok(Math.abs(cur.fov - prev.fov) < 0.6 && Math.abs(cur.roll - prev.roll) < 0.01, `the lens jumps at ${s.toFixed(2)}`);
      // the speed changes gradually...
      assert.ok(Math.abs(v - v0) < 4, `the speed jumps from ${v0.toFixed(1)} to ${v.toFixed(1)} at ${s.toFixed(2)}`);
      // ...and from the title to the landing, and from the last video to the end, it never comes to a standstill
      if ((s > 0.4 && s < m.room - 0.25) || (s > m.exit + 0.25 && s < m.total - 0.4)) assert.ok(v > 1, `it stops dead at ${s.toFixed(2)} (${v.toFixed(2)})`);
      prev = cur; v0 = v;
    }
  });

  test(`the camera stays inside the well, over the floor, with him in the picture (aspect ${aspect.toFixed(2)})`, () => {
    const m = marks(plan);
    for (let s = 0; s <= m.total; s += 0.02) {
      const sh = at(s, aspect);
      if (sh.pos[1] < WALL_TOP) assert.ok(Math.hypot(sh.pos[0], sh.pos[2]) < WALL.radius - 1.2, `into the wall at ${s.toFixed(2)}`);
      assert.ok(sh.pos[1] > 1, `into the floor at ${s.toFixed(2)}`);
      const [x, y] = project([SPOT[0], 1.2, SPOT[2]], sh, aspect);
      assert.ok(Math.abs(x) < 0.5 && Math.abs(y) < 0.95, `he is out of the picture at ${s.toFixed(2)}: ${x.toFixed(2)}, ${y.toFixed(2)}`);
    }
  });
}

test("a smooth curve goes through its keys, never past them", () => {
  const xs = [0, 1, 1.5, 4], ys = [2, 5, 5.5, -3];
  xs.forEach((x, i) => near(curve(xs, ys, x), ys[i], 1e-9));
  for (let x = -1; x < 5; x += 0.01) assert.ok(curve(xs, ys, x) <= 5.5 + 1e-9 && curve(xs, ys, x) >= -3 - 1e-9);
});

test("from above the well is seen whole at the end, larger at the start", () => {
  for (const aspect of [16 / 9, 0.5]) {
    const intro = at(0, aspect), end = at(marks(plan).total, aspect);
    assert.ok(intro.pos[1] > WALL_TOP && end.pos[1] > intro.pos[1]);
    assert.ok(topHeight(aspect, 0.5) > topHeight(aspect, 1));
  }
});

test("in the room the camera stands inside the well, behind him, facing the wall", () => {
  for (const aspect of ASPECTS) SETUPS.forEach((_, k) => {
    const sh = roomShot(k, aspect), d = view(sh);
    assert.ok(Math.hypot(sh.pos[0], sh.pos[2]) < WALL.radius * 0.95);
    const toHim = [SPOT[0] - sh.pos[0], SPOT[2] - sh.pos[2]];
    assert.ok(toHim[0] * d[0] + toHim[1] * d[2] > 0, "he is between the camera and the wall it looks at");
  });
  const a = rotY([1, 2, 3], 0.7), b = rotY(a, -0.7);
  near(b[0], 1, 1e-9); near(b[1], 2, 1e-9); near(b[2], 3, 1e-9);
});

test("every video has its own shot, no two alike in a row, and the camera rests on it", () => {
  for (let k = 0; k + 1 < plan.count; k++) {
    const a = at(stopOf(plan, k), 16 / 9), b = at(stopOf(plan, k + 1), 16 / 9);
    assert.ok(move(a, b) > 0.5, `videos ${k} and ${k + 1} are shot from the same place`);
    assert.ok(move(a, at(stopOf(plan, k) + 0.04, 16 / 9)) < 0.02, `it does not rest on video ${k}`);
  }
});

test("he stands on one spot the whole way, on the floor inside the well, like the man in the reel", () => {
  const mk = markAt();
  assert.equal(mk.x, SPOT[0]);
  assert.equal(mk.z, SPOT[2]);
  assert.ok(Math.hypot(mk.x, mk.z) < WALL.radius - 1.5);
});

test("he stands with his back to the camera, facing the wall", () => {
  const mk = markAt();
  SETUPS.forEach((_, k) => {
    const cam = roomShot(k, 16 / 9), d = view(cam), flat = Math.hypot(d[0], d[2]);
    const f = [Math.sin(mk.face), Math.cos(mk.face)];
    assert.ok((f[0] * d[0] + f[1] * d[2]) / flat > 0.95, "he faces the wall");
  });
});

test("the big screen hangs over his head, whole, clear of him, the top bar and the sides, from every shot", () => {
  for (const aspect of ASPECTS) SETUPS.forEach((_, k) => {
    const shot = roomShot(k, aspect);
    const head = project([SPOT[0], HEAD_TOP, SPOT[2]], shot, aspect);
    for (const ratio of [16 / 9, 9 / 16]) {
      const say = `aspect ${aspect.toFixed(2)}, shot ${k}, ${ratio > 1 ? "wide" : "tall"} video`;
      const f = frontScreen(shot, aspect, ratio);
      near(f.w / f.h, ratio, 1e-9);
      assert.ok(f.z < MAN_AT[2], `${say}: nearer than he is, so it could cover him`);
      const [bl, br, tl, tr] = screenCorners(shot, aspect, f.y, f.w, f.h).map((p) => project(p, shot, aspect));
      const edge = bl[1] + ((br[1] - bl[1]) * (head[0] - bl[0])) / (br[0] - bl[0]);
      assert.ok(edge > head[1] && edge < head[1] + 0.1, `${say}: its edge is at ${edge.toFixed(2)}, his head at ${head[1].toFixed(2)}`);
      assert.ok(Math.max(tl[1], tr[1]) < 0.88, `${say}: under the top bar`);
      for (const c of [bl, br, tl, tr]) assert.ok(Math.abs(c[0]) < (aspect < 1 ? 0.94 : 0.68), `${say}: too far to the side`);
      // a good part of the picture is video
      assert.ok(Math.max(tl[1], tr[1]) - edge > (aspect < 1 ? 0.4 : 0.8), `${say}: too small`);
      // it may hang at an angle, but never so much that it is awkward to watch
      assert.ok(Math.abs(Math.atan2(tr[1] - tl[1], (tr[0] - tl[0]) * aspect)) < 0.11, `${say}: it leans too far`);
    }
  });
});

test("the camera swings round him on the way down and ends straight behind him", () => {
  const m = marks(plan), top = at(0, 16 / 9), room = at(m.room, 16 / 9);
  near(room.yaw - top.yaw, SWING, 1e-9);
  near(room.yaw, ROOM_YAW, 1e-9);
  // always the same way round
  let last = top.yaw;
  for (let s = 0; s <= m.room; s += 0.01) { const y = at(s, 16 / 9).yaw; assert.ok(y >= last - 1e-9, `it turns back at ${s.toFixed(2)}`); last = y; }
});

test("the dust floats inside the well: never into the wall or the floor, most of it in the room, the rest up the well", () => {
  const n = 2000, { pos, seed } = scatter(n);
  let room = 0;
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    // its wander adds at most WANDER sideways and 0.6 WANDER up or down
    assert.ok(Math.hypot(x, z) + WANDER * Math.SQRT2 < WALL.radius - 0.5, `speck ${i} reaches the wall`);
    assert.ok(y - WANDER * 0.6 > 0.2 && y < WALL_TOP + 2.5, `speck ${i} at height ${y.toFixed(2)}`);
    if (y < 7.5) room++;
    for (let k = 0; k < 4; k++) assert.ok(seed[i * 4 + k] >= 0 && seed[i * 4 + k] < 1);
  }
  assert.ok(room / n > 0.6 && room / n < 0.8, `${room} of ${n} in the room`);
  // the same dust every time the page opens
  assert.deepEqual(scatter(10).pos, scatter(10).pos);
});

test("on the wall a 16:9 picture takes two places side by side, at 16:9, and every row is filled exactly", () => {
  const count = 54, wide = (k: number) => k % 4 === 1;
  const panels = layout(count, wide);
  for (let r = 0; r < WALL.rows; r++) {
    const row = panels.filter((p) => p.r === r);
    assert.equal(row.reduce((n, p) => n + p.span, 0), WALL.cols, `row ${r}`);
    let c = 0;
    for (const p of row) { assert.equal(p.c, c); c += p.span; }
    for (const p of row) assert.equal(p.span === 2, wide(p.picture), `row ${r} place ${p.c}`);
    assert.ok(row.some((p) => p.span === 2), `row ${r} has no wide panel`);
  }
  near(WIDE_PANEL[0] / WIDE_PANEL[1], 16 / 9, 1e-9);
  // as wide as two places and the gap between them
  near(WIDE_PANEL[0], 2 * ((2 * Math.PI * WALL.radius) / WALL.cols) - ((2 * Math.PI * WALL.radius) / WALL.cols - WALL.panelW), 1e-9);
});
