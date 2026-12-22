/*
 * The zoetrope: the page is one long scroll over a fixed WebGL scene. The scroll is read every frame, given the weight
 * of a crane, and turned into a stage (plan.ts), a camera (cam.ts) and the turn of every row of screens (wall.ts).
 */

import * as THREE from "three";
import { VIDEOS, firstPicture, isWide, wallPictures } from "./data.ts";
import { clamp01, lerp, marks, planFor, settleOn, smoother, snapPoints, stageAt, stopOf, strokeOf, type Stage } from "./plan.ts";
import { nearestSlot, rowTurn } from "./wall.ts";
import { MAN_SCALE, ROOM_YAW, SCREEN_Z, frontScreen, inRoom, rotY, screenFaces, shotAt } from "./cam.ts";
import { markAt } from "./choreo.ts";
import { Atlas, Featured, Wall, coverFit, makeFloor } from "./scene.ts";
import { Man, glance } from "./man.ts";
import { Dust } from "./dust.ts";
import { Post } from "./post.ts";
import { UI, type Weights } from "./ui.ts";

/** Only in the test build: lets a test hold the clock and the scroll still, and move the camera. */
declare const __DEV__: boolean;
interface Hold { time?: number; s?: number; look?: number; cover?: number; pos?: [number, number, number]; yaw?: number; pitch?: number; fov?: number }

const html = document.documentElement;
const host = document.getElementById("deal");
const reduced = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const BG = new THREE.Color("#0c0a0b");
const BG_END = new THREE.Color("#1d0d11");
/** The light that throws his long shadow: from high up, behind and to the right, so it falls toward the front left. */
const LIGHT = new THREE.Vector3(-0.55, -0.5, 0.42);
/** In the room the big screen is the light: his shadow falls back from it, toward the camera. */
const SCREEN_LIGHT = new THREE.Vector3(...rotY([0.12, -0.55, 1], ROOM_YAW));
/** Seconds the opening shot takes when someone presses Enter. */
const RIDE = 11;
/** Where this script was loaded from: the model of the man sits next to it. */
const HERE = (document.currentScript as HTMLScriptElement | null)?.src || location.href;

/** Smooth, never-repeating wobble: three sines at odd rates. */
const wobble = (t: number, a: number, b: number, c: number, o: number) =>
  Math.sin(t * a + o) * 0.5 + Math.sin(t * b + o * 2.1) * 0.3 + Math.sin(t * c + o * 3.7) * 0.2;

function webgl(): THREE.WebGLRenderer | null {
  try {
    // the page itself only ever gets one flat, finished picture: smoothing its edges again would cost as much as the
    // whole scene and change nothing
    const r = new THREE.WebGLRenderer({ antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
    return r.getContext() ? r : null;
  } catch { return null; }
}

/** A picture's glow: its average colour, made vivid. */
function glowOf(img: HTMLImageElement, x: CanvasRenderingContext2D): THREE.Color {
  x.drawImage(img, 0, 0, 12, 12);
  const d = x.getImageData(0, 0, 12, 12).data;
  let r = 0, g = 0, b = 0, w = 0;
  for (let i = 0; i < d.length; i += 4) {
    // vivid pixels count more than grey ones
    const s = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) + 8;
    r += d[i] * s; g += d[i + 1] * s; b += d[i + 2] * s; w += s;
  }
  const col = new THREE.Color().setRGB(r / w / 255, g / w / 255, b / w / 255, THREE.SRGBColorSpace);
  const hsl = { h: 0, s: 0, l: 0 };
  col.getHSL(hsl);
  return new THREE.Color().setHSL(hsl.h, Math.max(0.75, hsl.s), 0.55);
}

function start() {
  if (!host) return;
  const renderer = webgl();
  if (!renderer || !VIDEOS.length) { html.classList.add("zt-fallback"); return; }
  html.classList.add("zt-on");
  try { history.scrollRestoration = "manual"; } catch { /* old browsers */ }

  const plan = planFor(VIDEOS.length);
  const m = marks(plan);
  const phone = Math.min(screen.width, screen.height) < 700;
  const touch = !!window.matchMedia?.("(pointer: coarse)").matches;
  if (touch) html.classList.add("zt-touch");

  // the scroll: a tall, empty page; the scene and the words stay fixed over it
  host.classList.add("zt");
  host.insertAdjacentHTML("afterbegin", `<div class="zt-scroll" aria-hidden="true">${snapPoints(plan).map((s) => `<i class="zt-snap" style="top:calc(var(--vh) * ${s.toFixed(3)})"></i>`).join("")}</div><i class="zt-tallest" aria-hidden="true"></i>`);
  const scroller = host.querySelector<HTMLElement>(".zt-scroll")!;
  renderer.domElement.className = "zt-canvas";
  host.prepend(renderer.domElement);
  // the grain and glow hide the difference between 1.5 and 2 pixels a point; the frame rate does not
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(BG);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 900);
  const pictures = wallPictures(VIDEOS);
  // the pictures of the wall: video k's first picture is cell k (the videos take turns, first pictures first)
  const pictureVideo = pictures.map((p) => VIDEOS.findIndex((v) => p.includes(`/${v.id}-`) || p === v.thumb));
  // a 16:9 video's pictures stay 16:9 on the wall, a 9:16 one's 9:16
  const atlas = new Atlas(pictures, phone ? 1280 : 2048, renderer.capabilities.maxTextureSize,
    pictureVideo.map((k) => k >= 0 && isWide(VIDEOS[k])));
  const fog = BG.clone();
  const wall = new Wall(atlas, fog);
  // his shaders are built before he appears, off the main thread where the browser can, so he never costs a frame
  const man = new Man(new URL("man.glb?v=1", HERE).href, LIGHT, (model) => post.build(model, camera, scene));
  const floor = makeFloor();
  const floorU = (floor.material as THREE.ShaderMaterial).uniforms;
  // white specks floating in the air of the well
  const dust = new Dust(phone ? 340 : 680);
  scene.add(wall.mesh, wall.mirror, floor, man.group, dust.points);
  const post = new Post(renderer, phone ? 0.22 : 0.3, phone);

  // two video elements: the one on the screen, and the next one, loaded during the swap
  const mkVideo = () => {
    const v = document.createElement("video");
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = "auto"; v.crossOrigin = "anonymous";
    v.setAttribute("playsinline", "");
    return v;
  };
  let vA = mkVideo(), vB = mkVideo();
  let tA = new THREE.VideoTexture(vA), tB = new THREE.VideoTexture(vB);
  tA.colorSpace = tB.colorSpace = THREE.SRGBColorSpace;
  const featured = new Featured(atlas, tA, tB);
  scene.add(featured.group);
  const U = featured.uniforms;
  // nothing is built in the middle of a move: the wall's picture sheet and every shader, the screen's too, are ready
  // before the first picture is shown
  atlas.prepare(renderer);
  let built = false;
  renderer.domElement.addEventListener("webglcontextrestored", () => atlas.refill(renderer));
  const wait = new Promise((done) => setTimeout(done, 4000));
  Promise.race([Promise.all([post.build(scene, camera), post.buildLens()]), wait]).catch(() => undefined).then(() => { built = true; });

  const colors = VIDEOS.map(() => new THREE.Color("#ff7a1a"));
  // each video's light is the colour of its first picture, taken as it goes onto the wall
  const tiny = document.createElement("canvas");
  tiny.width = tiny.height = 12;
  const tinyCtx = tiny.getContext("2d", { willReadFrequently: true })!;
  atlas.onPicture = (i, img) => {
    const k = VIDEOS.findIndex((v) => firstPicture(v) === pictures[i]);
    if (k < 0) return;
    colors[k] = glowOf(img, tinyCtx);
    if (k === shown) U.uColA.value.copy(colors[k]);
    ui.setColor(k, `#${colors[k].getHexString()}`);
  };

  const ratioOf = (k: number) => (isWide(VIDEOS[k]) ? 16 / 9 : 9 / 16);

  let sound = false;
  let shown = 0, readyA = 0;
  let swap: null | { k: number; asked: number; t0: number } = null;
  // a browser may refuse to start a video with its sound on: then it plays without, never a frozen picture. One that
  // refuses altogether (a phone saving its battery) is asked again now and then, not sixty times a second
  const refused = new WeakMap<HTMLVideoElement, number>();
  const play = (el: HTMLVideoElement) => {
    if (performance.now() < (refused.get(el) ?? 0)) return;
    const no = (e: unknown) => { if ((e as Error)?.name === "NotAllowedError") refused.set(el, performance.now() + 1500); };
    el.play()?.catch((e) => { if (el.muted || (e as Error)?.name !== "NotAllowedError") no(e); else { el.muted = true; el.play()?.catch(no); } });
  };
  const load = (el: HTMLVideoElement, k: number) => {
    const src = new URL(VIDEOS[k].file, location.href).href;
    if (el.src !== src) { el.src = src; el.load(); }
  };
  // while the player is open the room lets go of its videos: a browser gives a file to one reader at a time, so the
  // player would wait until the room had finished downloading the same video. The last picture stays on the screen,
  // and the video goes on from there once the player is closed
  let away: null | { at: number } = null, held = false;
  const letGoOfVideos = () => {
    away = { at: vA.currentTime };
    held = vA.readyState >= 2;
    for (const el of [vA, vB]) { el.pause(); if (el.hasAttribute("src")) { el.removeAttribute("src"); el.load(); } }
  };
  const takeVideosBack = (at: number) => {
    away = null;
    if (primed) { load(vA, shown); if (at > 0) vA.currentTime = at; }
    if (swap) { load(vB, swap.k); vB.muted = !sound; play(vB); }
  };
  // the first video loads only once the camera is on its way down, so the intro stays light
  let primed = false;
  U.uCellA.value.set(...atlas.cell(0));

  // Enter plays the whole opening shot, from the top of the well to the first video, like pressing play on a film.
  // Any touch of the page takes the camera back
  let ride: null | { from: number; t: number } = null;
  // a jump past several videos is a cut, not a race through all of them: down to black, there, and up again
  let cut: null | { top: number; t: number; done: boolean } = null;
  const travel = (to: number) => {
    ride = null;
    const top = to * vh;
    if (reduced) scrollTo({ top, behavior: "instant" });
    else if (Math.abs(top - scrollY) > 2.2 * vh) cut = { top, t: 0, done: false };
    else scrollTo({ top, behavior: "smooth" });
  };
  let touchedAt = -1e9; // the last wheel turn or key: the page settles on a video a moment after it
  for (const e of ["wheel", "touchstart", "keydown", "pointerdown"] as const) addEventListener(e, () => { ride = null; touchedAt = performance.now(); }, { passive: true });
  let rested: number | null = null; // the video the page last came to rest on
  let lastS = -1, movedAt = 0, pressed = false;
  // a finger that scrolls gets its pointer events taken away, so fingers are counted by their touches
  addEventListener("pointerdown", (e) => { if (e.pointerType !== "touch") pressed = true; }, { passive: true });
  for (const e of ["pointerup", "pointercancel"] as const) addEventListener(e, (p) => { if (p.pointerType !== "touch") { pressed = false; touchedAt = performance.now(); } }, { passive: true });
  addEventListener("touchstart", () => { pressed = true; }, { passive: true });
  for (const e of ["touchend", "touchcancel"] as const) addEventListener(e, (t) => { pressed = t.touches.length > 0; touchedAt = performance.now(); }, { passive: true });
  // something lies over the scene: the player, or the list of videos
  const player = document.getElementById("player");
  const covered = () => html.classList.contains("zt-index-open") || !!player?.classList.contains("open");
  // the name in the top bar goes back to the opening
  document.querySelector("[data-wordmark]")?.addEventListener("click", (e) => { e.preventDefault(); travel(0); });
  /** One video on or back, from wherever the page is heading. False outside the room. */
  let aim = 0, aimAt = -1e9;
  const step = (by: number): boolean => {
    const s = scrollY / vh, now = performance.now();
    if (s < m.room - 0.2 || s > m.exit) return false;
    const k = (now - aimAt < 700 ? aim : Math.round((s - m.room) / plan.per)) + by;
    if (k < 0 || k > plan.count) return false;
    aim = Math.min(k, plan.count - 1); aimAt = now;
    travel(k === plan.count ? m.total : stopOf(plan, k));
    return true;
  };
  const KEYS: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, " ": 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 };
  addEventListener("keydown", (e) => {
    const by = KEYS[e.key];
    if (!by || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || covered()) return;
    if (e.key === " " && (e.target as HTMLElement)?.closest?.("button, a, input, textarea, video")) return;
    if (step(e.key === " " && e.shiftKey ? -1 : by)) e.preventDefault();
  });

  const ui = new UI(host, VIDEOS, touch, {
    enter: (withSound) => {
      setSound(withSound);
      if (reduced) travel(m.room); else ride = { from: scrollY / vh, t: 0 };
    },
    goTo: (k) => travel(stopOf(plan, k)),
    contact: () => travel(m.total),
    play: (k) => { vA.pause(); window.openVideo?.(VIDEOS[k].id); },
    sound: () => setSound(!sound),
  });
  function setSound(on: boolean) {
    sound = on;
    vA.muted = !on;
    // on a tap or a click: phones let only a video that was started or loaded by one play with its sound later
    if (on) for (const el of [vA, vB]) { if (el.src) { refused.delete(el); play(el); } else el.load(); }
    ui.setSound(on);
  }

  // size: on a phone the picture is as tall as the window ever gets, so the address bar sliding away while you scroll
  // neither shifts the story nor makes every picture of the lens again
  const tallest = host.querySelector<HTMLElement>(".zt-tallest")!;
  let vh = 0, vw = 0;
  const resize = () => {
    const h = touch ? Math.max(innerHeight, tallest.offsetHeight) : innerHeight, w = innerWidth;
    if (w === vw && h === vh) return;
    const at = vh ? scrollY / vh : 0;
    vh = h; vw = w;
    host.style.setProperty("--vh", vh + "px");
    scroller.style.height = `${(m.total + 1) * vh}px`;
    draw();
    camera.aspect = vw / vh;
    camera.updateProjectionMatrix();
    // a turned phone or a new window size stays at the same place in the story
    if (at > 0) scrollTo({ top: at * vh, behavior: "instant" });
  };
  const draw = () => { renderer.setSize(vw, vh); post.resize(); };
  resize();
  addEventListener("resize", resize);

  // a click on a screen: the one in front plays, one on the wall comes forward
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  const pick = (e: PointerEvent | MouseEvent) => {
    ptr.set((e.clientX / vw) * 2 - 1, -(e.clientY / vh) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects([featured.group, wall.mesh], true)[0];
    if (!hit) return null;
    // the video its words name, also in the moment when the screen is still changing from the one before
    if (hit.object !== wall.mesh) return { front: true, k: stage.active };
    const id = hit.instanceId ?? -1;
    const cell = wall.cellOf(id);
    return { front: false, k: pictureVideo[cell] ?? -1 };
  };
  renderer.domElement.addEventListener("click", (e) => {
    const p = pick(e);
    if (!p || p.k < 0) return;
    if (p.front && featured.group.visible) ui_play(p.k);
    // with a finger only the big screen counts: a tap beside it must not throw you to some other video
    else if (!touch && (stage.name === "room" || stage.name === "land")) travel(stopOf(plan, p.k));
  });
  // among the videos a swipe is ours, up or sideways: the picture gives a little under the finger, and on letting go it
  // is one video on, or back, whatever the length of the swipe. Everywhere else the page scrolls as any page does
  let swipe: null | { x: number; y: number; t: number; k: number; way: "" | "x" | "y" } = null;
  host.addEventListener("touchstart", (e) => {
    swipe = null;
    if (e.touches.length !== 1 || covered() || !html.classList.contains("zt-strict")) return;
    const now = performance.now(), at = Math.round((scrollY / vh - m.room) / plan.per);
    swipe = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: now, k: now - aimAt < 900 ? aim : Math.min(plan.count - 1, Math.max(0, at)), way: "" };
  }, { passive: true });
  host.addEventListener("touchmove", (e) => {
    if (!swipe) return;
    if (e.touches.length !== 1) { swipe = null; return; }
    const dx = swipe.x - e.touches[0].clientX, dy = swipe.y - e.touches[0].clientY;
    if (!swipe.way && Math.max(Math.abs(dx), Math.abs(dy)) > 8) swipe.way = Math.abs(dy) >= Math.abs(dx) ? "y" : "x";
    if (!swipe.way) return;
    if (e.cancelable) e.preventDefault();
    const pull = (swipe.way === "y" ? dy : dx) / (vh * 0.8);
    scrollTo({ top: (stopOf(plan, swipe.k) + plan.per * Math.max(-0.4, Math.min(0.4, pull))) * vh, behavior: "instant" });
  }, { passive: false });
  const letGo = (e: TouchEvent) => {
    if (!swipe || !swipe.way) { swipe = null; return; }
    const { x, y, t, k, way } = swipe, now = performance.now(), end = e.changedTouches[0];
    swipe = null;
    const to = k + (e.type === "touchcancel" ? 0 : strokeOf(way === "y" ? y - end.clientY : x - end.clientX, now - t));
    aim = Math.min(plan.count - 1, Math.max(0, to)); aimAt = now;
    // before the first video and after the last it leads out of the room, where the page scrolls freely again
    travel(m.room + plan.per * to);
  };
  host.addEventListener("touchend", letGo, { passive: true });
  host.addEventListener("touchcancel", letGo, { passive: true });
  // the camera leans a little with the pointer, so the room has depth even when nothing scrolls
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  renderer.domElement.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    lean.tx = (e.clientX / vw) * 2 - 1; lean.ty = (e.clientY / vh) * 2 - 1;
    const p = pick(e);
    renderer.domElement.style.cursor = p && p.k >= 0 && (p.front || stage.name === "room") ? "pointer" : "";
  });
  const ui_play = (k: number) => { vA.pause(); window.openVideo?.(VIDEOS[k].id); };

  let eased = scrollY / vh;
  let glide = 0;               // how fast the camera moves along its rail, viewport heights a second
  let stage: Stage = stageAt(plan, eased);
  let slot = 0;                // the panel of the bottom row the screen comes off
  let flying = false;
  let last = performance.now();
  const clock = { t: 0 };
  const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), dummy = new THREE.Object3D();
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
  const shadowDir = new THREE.Vector3(), v3 = new THREE.Color(), v4 = new THREE.Color(), WHITE = new THREE.Color(1, 1, 1);
  // the man stands on one spot the whole way, facing the wall
  const spot = markAt();
  const fig = { x: spot.x, z: spot.z };
  man.root.position.set(spot.x, 0, spot.z);
  man.root.rotation.y = spot.face;
  man.root.scale.setScalar(MAN_SCALE);
  floorU.uFig.value.set(spot.x, spot.z);
  {
    // where the big screen's light lies on the floor: under it and a little toward him
    const under = rotY([0, 0, SCREEN_Z + 1.2], ROOM_YAW);
    floorU.uScreenAt.value.set(under[0], under[2]);
  }
  camera.rotation.order = "YXZ";
  // the camera's own motion, for the streaks and the bank; a push-in each time a new video comes forward
  const prevPos = new THREE.Vector3(), prevDir = new THREE.Vector3(), dir = new THREE.Vector3();
  let prevYaw = NaN, bank = 0;
  let pushAt = -1e9;
  // the picture comes up from black once enough of the wall is there
  let opened = reduced ? 1 : 0, waited = 0, settled = 0;
  let learned = false; // whether they have moved on to a second video by themselves: then the hint goes
  if (reduced) html.classList.add("zt-open");
  // a slow device gives up resolution first (that is what costs, and hardly shows under the grain), then the glow,
  // then the soft focus, so it keeps moving smoothly
  const FULL = renderer.getPixelRatio(), LOWER = [1, 0.8, 0.65].filter((r) => r < FULL);
  const perf = { sum: 0, n: 0, step: 0, focus: true, glow: true, first: 0, done: false };
  const sharpness = (ratio: number) => { renderer.setPixelRatio(ratio); draw(); };
  const hold: Hold = {};
  if (__DEV__) (window as unknown as { __zt: unknown }).__zt = { hold, plan, m, perf, camera, man, renderer, scene, post, wall, floor, featured, dust, get stage() { return stage; }, get glide() { return glide; }, travel };

  const frame = (now: number) => {
    requestAnimationFrame(frame);
    // covered by the player or the list there is nothing to draw: the whole device is there for the video
    if (covered()) {
      if (!vA.paused) vA.pause();
      if (!away && player?.classList.contains("open")) letGoOfVideos();
      last = now;
      return;
    }
    if (away) takeVideosBack(away.at);
    // at rest, a fast screen gets every other picture: nobody sees the difference, the battery does
    const still = !ride && !cut && !swap && Math.abs(glide) < 0.01 && now - touchedAt > 600;
    if (!built || (still && now - last < 11)) return;
    const raw = (now - last) / 1000;
    const dt = Math.min(0.064, raw);
    last = now;
    // measured once the page has settled: while everything loads the frames are slow whatever the picture
    if (opened >= 1 && settled < 1.2) settled += Math.min(0.3, raw);
    else if (!document.hidden && raw < 0.4 && settled >= 1.2) {
      perf.sum += raw; perf.n++;
      if (perf.sum > 1.4) {
        const avg = perf.sum / perf.n;
        perf.sum = 0; perf.n = 0;
        if (avg > 1 / 46 && !perf.done && !__DEV__) {
          perf.first ||= avg;
          if (perf.step >= 2 && avg > perf.first * 0.92) {
            // less than half the pixels and no faster: the browser itself holds the frame rate down (saving the
            // battery), so the full picture costs nothing
            sharpness(FULL);
            perf.glow = perf.focus = perf.done = true;
          } else if (perf.step < LOWER.length) sharpness(LOWER[perf.step++]);
          else if (perf.glow) perf.glow = false;
          else { perf.focus = false; perf.done = true; }
        }
      }
    }
    if (!reduced) clock.t += dt;
    if (__DEV__ && hold.time !== undefined) clock.t = hold.time;
    const aspect = vw / vh, tall = aspect < 1;

    // the opening shot, and cuts
    let shutter = 1;
    if (ride) {
      ride.t += dt / RIDE;
      // away gently, a steady run, a long soft landing
      const u = clamp01(ride.t), a = 0.16, b = 0.3, top = 1 / (1 - (a + b) / 2);
      const p = u < a ? (top * u * u) / (2 * a) : u < 1 - b ? top * (u - a / 2) : 1 - (top * (1 - u) * (1 - u)) / (2 * b);
      scrollTo({ top: lerp(ride.from, m.room, p) * vh, behavior: "instant" });
      if (ride.t >= 1) ride = null;
    }
    if (cut) {
      cut.t += Math.min(0.25, raw); // by the clock: a slow device must not sit in the dark
      if (!cut.done) {
        shutter = 1 - smoother(cut.t / 0.24);
        if (cut.t >= 0.26) {
          scrollTo({ top: cut.top, behavior: "instant" });
          eased = scrollY / vh; glide = 0; prevYaw = NaN;
          cut.done = true; cut.t = 0;
        }
      } else {
        shutter = smoother((cut.t - 0.12) / 0.6);
        if (cut.t > 0.75) cut = null;
      }
    }

    // the scroll, with the weight of a camera on a crane: it takes a moment to get going and a moment to settle, and
    // never jolts (a critically damped spring)
    const s = __DEV__ && hold.s !== undefined ? hold.s : scrollY / vh;
    if (reduced || (__DEV__ && hold.s !== undefined)) { eased = s; glide = 0; }
    else {
      const w = 5.6, x = eased - s, k = (glide + w * x) * dt, e = Math.exp(-w * dt);
      glide = (glide - w * k) * e;
      eased = s + (x + k) * e;
      if (Math.abs(s - eased) < 1e-4 && Math.abs(glide) < 1e-3) { eased = s; glide = 0; }
    }
    const speed = Math.abs(glide);
    stage = stageAt(plan, eased);
    const here = inRoom(stage);
    // the page settles on each video, only in the room. A finger coming in is caught by the first one (zt.css); a wheel, a
    // trackpad, the scroll bar or a slow drag moves freely, and once it rests the page goes on to the next video
    const strict = touch && !ride && !cut && rested !== null, snapping = touch && !ride && !cut && !strict;
    if (snapping !== html.classList.contains("zt-snapping")) html.classList.toggle("zt-snapping", snapping);
    // once it has come to rest on a video, swipes are taken one by one (above)
    if (strict !== html.classList.contains("zt-strict")) html.classList.toggle("zt-strict", strict);
    if (Math.abs(s - lastS) * vh > 0.5) { lastS = s; movedAt = now; }
    if (s < m.room - 0.4 || s > m.exit) rested = null;
    else if (!ride && !cut && !pressed && now - Math.max(movedAt, touchedAt) > (touch ? 170 : 130)) {
      const k = settleOn(plan, s, rested);
      if (k >= 0) {
        rested = k;
        if (Math.abs(stopOf(plan, k) - s) * vh > 1.5) { movedAt = now; travel(stopOf(plan, k)); }
      }
    }
    const shot = shotAt(stage, plan, aspect, eased);

    // a screen of the bottom row flares white, comes off the wall and floats out before him; on the way out it goes back
    const flash = stage.name === "land" ? band(stage.t, 0.42, 0.52, 0.56, 0.7) : 0;
    const fly = stage.name === "land" ? smoother((stage.t - 0.54) / 0.42) : stage.name === "room" ? 1 : stage.name === "exit" ? 1 - smoother(stage.t / 0.38) : 0;

    // the man: he stands and waits, glancing round now and then; he looks up as the screen comes to him, and back at
    // it each time a new video comes on; the flare makes him lift a hand against the light
    const caught = 1 - smoother((now - pushAt - 2600) / 1800);
    const look = hold.look ?? glance(clock.t) * (1 - caught);
    const up = stage.name === "land" ? smoother((stage.t - 0.5) / 0.4) : stage.name === "room" ? 1 : stage.name === "exit" ? 1 - smoother(stage.t / 0.4) : 0;
    man.update({
      dist: 0, walk: 0, reach: 0, look: reduced ? 0 : look, lift: 0.03 + 0.3 * up * (1 - 0.45 * Math.min(1, Math.abs(look))),
      dt: reduced ? 0 : dt, time: clock.t,
      coverR: reduced ? 0 : hold.cover ?? (stage.name === "land" ? band(stage.t, 0.43, 0.55, 0.7, 0.9) : 0),
    });
    // his shadow turns round him as you come down, the light circling; then the big screen is the light and it falls
    // back toward the camera
    const spin = (250 * Math.PI / 180) * clamp01(eased / m.room);
    shadowDir.copy(LIGHT).applyAxisAngle(THREE.Object3D.DEFAULT_UP, spin).lerp(SCREEN_LIGHT, stage.name === "land" ? smoother((stage.t - 0.4) / 0.35) : here);
    man.shadow(shadowDir, 0.55);
    const leak = stage.name === "land" ? 0.32 * band(stage.t, 0.45, 0.55, 0.6, 0.92) : 0;

    // the lens: the shot, then a hand on the camera (more when it moves), a slow slide that never quite stops, and a
    // lean with the pointer. The slide and the lean turn the camera back toward what it films, so only the depth moves
    const t = clock.t, live = reduced ? 0 : 1;
    const ease = 1 - Math.exp(-2.6 * dt);
    lean.x += (lean.tx - lean.x) * ease; lean.y += (lean.ty - lean.y) * ease;
    const reach = lerp(0.25 + 0.012 * shot.pos[1], 1, here); // how far it slides: less on the way down
    const slideX = live * reach * (Math.sin(t * 0.19) * 0.26 + lean.x * 0.42);
    const slideY = live * reach * (Math.sin(t * 0.15 + 1) * 0.07 - lean.y * 0.14);
    const push = live * 0.5 * Math.sin(Math.PI * clamp01((now - pushAt) / 1500)) * here;
    const aimAt = lerp(Math.max(6, shot.pos[1]), 9, here);
    const shake = live * (0.0016 + 0.0045 * Math.min(1, speed));
    if (Number.isNaN(prevYaw)) prevYaw = shot.yaw;
    const turning = dt > 0 ? (shot.yaw - prevYaw) / dt : 0;
    prevYaw = shot.yaw;
    bank += (Math.max(-0.05, Math.min(0.05, turning * 0.05)) * live - bank) * (1 - Math.exp(-3 * dt));
    camera.rotation.set(
      shot.pitch - live * Math.max(-0.02, Math.min(0.02, glide * 0.011)) - Math.atan2(slideY, aimAt) + shake * wobble(t, 0.7, 1.6, 2.7, 1),
      shot.yaw + Math.atan2(slideX, aimAt) + shake * wobble(t, 0.6, 1.4, 2.3, 4),
      shot.roll + bank + shake * 0.7 * wobble(t, 0.5, 1.1, 1.9, 6),
    );
    camera.position.set(...shot.pos)
      .addScaledVector(v1.set(1, 0, 0).applyQuaternion(camera.quaternion), slideX)
      .addScaledVector(v1.set(0, 1, 0).applyQuaternion(camera.quaternion), slideY)
      .addScaledVector(v1.set(0, 0, -1).applyQuaternion(camera.quaternion), push);
    // the lens opens a little with speed
    let fov = shot.fov + live * Math.min(5, speed * 1.7);
    if (__DEV__ && hold.pos) { camera.position.set(...hold.pos); camera.rotation.set(hold.pitch ?? 0, hold.yaw ?? 0, 0); fov = hold.fov ?? 40; }
    if (Math.abs(camera.fov - fov) > 0.005) { camera.fov = fov; camera.updateProjectionMatrix(); }
    // how fast the camera rushes and turns: that is what streaks the picture
    camera.getWorldDirection(dir);
    const rush = dt > 0 ? prevPos.distanceTo(camera.position) / dt : 0;
    const turnRate = dt > 0 ? prevDir.angleTo(dir) / dt : 0;
    prevPos.copy(camera.position); prevDir.copy(dir);

    // the rows turn while you descend and rise; in the room they only drift
    const rowScroll = eased < m.room ? eased : eased > m.exit ? m.room + (eased - m.exit) : m.room;
    wall.place(rowScroll, clock.t);
    const low = shot.pos[1] < 15;
    wall.mirror.visible = low;
    man.reflect(low && (tall || stage.name !== "room"));

    // the end is lit warmer: the set fades to a deep maroon as the camera rises out
    const warm = stage.name === "end" ? 1 : stage.name === "exit" ? smoother((stage.t - 0.4) / 0.6) : 0;
    fog.copy(BG).lerp(BG_END, warm);
    // the house lights: the wall dims and goes soft behind the title, behind the screen in the room and behind the
    // last words, so what matters is the one bright, sharp thing in the picture
    const title = 1 - smoother(eased / m.descent);
    wall.uniforms.uHouse.value = 1 - 0.35 * title - 0.76 * here - 0.7 * warm;
    wall.uniforms.uSoft.value = Math.min(1, 0.45 * title + here + warm);
    wall.uniforms.uNear.value = 1;
    // the dark between the screens is as soft as they are, so their edges melt into it
    renderer.setClearColor(fog, 1 - wall.uniforms.uSoft.value);
    floorU.uHouse.value = 1 - 0.45 * here - 0.5 * warm;

    const turn0 = rowTurn(0, rowScroll, clock.t);
    if (fly <= 0 && flash <= 0) {
      if (flying) { wall.setDim(slot, 1); wall.restoreCell(slot); flying = false; }
      slot = wall.panelAt(0, nearestSlot(turn0, Math.PI + ROOM_YAW));
    } else if (!flying) {
      flying = true;
      wall.setCellPicture(slot, atlas.cell(shown), isWide(VIDEOS[shown]));
    }
    if (flying) wall.setDim(slot, fly > 0.04 ? 0.08 : 1 + 3.2 * flash);
    wall.uniforms.uTime.value = clock.t;
    dust.update(clock.t, renderer.getPixelRatio());
    featured.group.visible = fly > 0.001;
    // the light in the room turns with the videos, from one's colour to the next's
    const hue = v4.copy(U.uColA.value).lerp(U.uColB.value, smoother((U.uMix.value - 0.15) / 0.7));
    floorU.uScreen.value.copy(hue).multiplyScalar(0.42 * fly + 0.9 * flash);
    // the focus is pulled: the picture goes soft as it is swapped, and comes up sharp as the new one
    U.uSharp.value = reduced ? 1 : 1 - 0.95 * band(U.uMix.value, 0, 0.4, 0.55, 1);
    if (!featured.group.visible) man.light(hue, 0, v1.set(0, 0, -1));
    if (featured.group.visible) {
      const from = wall.poseOf(slot, turn0);
      const swapT = swap && swap.t0 ? smoother((now - swap.t0) / 900) : 0;
      // as big as fits: over his head, under the top bar, never wider than the picture allows
      const a = frontScreen(shot, aspect, ratioOf(shown)), b = swap ? frontScreen(shot, aspect, ratioOf(swap.k)) : a;
      const w = lerp(a.w, b.w, swapT), h = lerp(a.h, b.h, swapT);
      v1.set(from.x, from.y, from.z);
      v2.set(...rotY([0, lerp(a.y, b.y, swapT), a.z], ROOM_YAW));
      // it hangs there like a real screen: seen from the side it has a side
      dummy.position.copy(v2);
      dummy.lookAt(...screenFaces(shot, aspect));
      q2.copy(dummy.quaternion);
      q1.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, from.yaw);
      featured.group.position.lerpVectors(v1, v2, fly);
      featured.group.position.y += Math.sin(Math.PI * fly) * 0.9 + Math.sin(t * 0.5) * 0.035 * fly * live;
      featured.group.quaternion.slerpQuaternions(q1, q2, fly);
      // from the panel's own size to the screen's: the same shape all the way, so the picture is never squeezed
      const [pw, ph] = wall.sizeOf(slot);
      featured.size(lerp(pw, w, fly), lerp(ph, h, fly));
      featured.uniforms.uFrame.value = 0.05 * fly;
      featured.glowOpacity(fly);
      // its light on him, in its colour
      man.light(v3.copy(hue).lerp(WHITE, 0.35), 2.1 * fly + 2.6 * flash, v1.set(featured.group.position.x - fig.x, featured.group.position.y - 1.8, featured.group.position.z - fig.z));
      U.uFitA.value.copy(coverFit(ratioOf(shown), w / h));
      if (swap) U.uFitB.value.copy(coverFit(ratioOf(swap.k), w / h));
    }

    if (!primed && stage.name !== "intro" && !(stage.name === "descent" && stage.t < 0.4)) { primed = true; load(vA, shown); }

    // play the video in front only while it is out
    const want = fly > 0.25;
    if (want && vA.paused) play(vA);
    if (!want && !vA.paused) vA.pause();
    if (vA.readyState >= 2) { held = false; readyA = Math.min(1, readyA + dt * 4); } else if (!held) readyA = 0;
    U.uReadyA.value = readyA;

    // another video's turn: load it, then swap through the strips
    const next = stage.active;
    if (!swap && next !== shown) {
      swap = { k: next, asked: now, t0: 0 };
      if (stage.name === "room") pushAt = now;
      load(vB, next);
      vB.muted = !sound;
      play(vB);
      U.uCellB.value.set(...atlas.cell(next));
      U.uColB.value.copy(colors[next]);
      U.uReadyB.value = 0;
    }
    if (swap) {
      if (!swap.t0 && (vB.readyState >= 2 || now - swap.asked > 450 || reduced)) swap.t0 = now;
      U.uReadyB.value = vB.readyState >= 2 ? 1 : 0;
      const t = swap.t0 ? (reduced ? 1 : clamp01((now - swap.t0) / 900)) : 0;
      U.uMix.value = t;
      if (t >= 1) {
        // the next video is now the one on the screen
        [vA, vB] = [vB, vA];
        [tA, tB] = [tB, tA];
        U.uA.value = tA; U.uB.value = tB;
        U.uCellA.value.copy(U.uCellB.value);
        U.uColA.value.copy(U.uColB.value);
        U.uFitA.value.copy(U.uFitB.value);
        readyA = U.uReadyB.value;
        U.uMix.value = 0;
        vB.pause();
        vA.muted = !sound;
        held = false;
        shown = swap.k;
        if (flying) wall.setCellPicture(slot, atlas.cell(shown), isWide(VIDEOS[shown]));
        swap = null;
      }
    }

    ui.setActive(stage.active);
    ui.setColor(stage.active, `#${colors[stage.active].getHexString()}`);
    if (stage.name === "room" && stage.room > 0.6) learned = true;
    const w = weights(stage);
    w.next = learned ? 0 : w.room * here;
    ui.frame(w);
    ui.rail(stage.room / Math.max(1, plan.count - 1));
    ui.bars(reduced ? 0 : bars(stage));
    atlas.flush(renderer, now, opened > 0 ? 1 : 4);
    if (opened < 1) {
      // by the clock on the wall, not by frames: the first ones are slow while everything loads
      const real = Math.min(0.3, raw);
      waited += real;
      if (opened > 0 || waited > 1 || atlas.arrived >= Math.min(72, atlas.count)) opened = Math.min(1, opened + real / 1.4);
      if (opened > 0) html.classList.add("zt-open");
    }
    const zoom = reduced ? 0 : Math.min(0.045, rush * 0.0016 + turnRate * 0.006);
    post.render(scene, camera, {
      bloom: perf.glow ? 0.5 : 0, focus: perf.focus, zoom, chroma: 0.01 + zoom * 0.3, vignette: 0.55 + 0.1 * warm, time: clock.t,
      leak: reduced ? 0 : leak, fade: smoother(opened) * shutter,
    });
  };
  requestAnimationFrame(frame);
}

const band = (t: number, a: number, b: number, c: number, d: number) =>
  Math.max(0, Math.min(1, smoother((t - a) / (b - a)), 1 - smoother((t - c) / (d - c))));

/** How far the black bars of a wide film are in: they close as the camera drops into the well and open again as the
 *  first screen settles before him, and once more on the way out. */
const bars = (s: Stage): number =>
  s.name === "descent" ? smoother(s.t / 0.18) : s.name === "land" ? 1 - smoother((s.t - 0.72) / 0.28)
    : s.name === "exit" ? band(s.t, 0.1, 0.35, 0.7, 0.95) : 0;

/** Which words show at a stage. */
function weights(s: Stage): Weights {
  const w: Weights = { intro: 0, hint: 0, b1: 0, b2: 0, b3: 0, room: 0, next: 0, end: 0 };
  if (s.name === "intro") { w.intro = 1 - smoother((s.t - 0.55) / 0.45); w.hint = 1 - smoother(s.t / 0.4); }
  if (s.name === "descent") { w.b1 = band(s.t, 0.08, 0.2, 0.42, 0.52); w.b2 = band(s.t, 0.5, 0.6, 0.86, 0.97); }
  if (s.name === "land") { w.b3 = band(s.t, 0.02, 0.12, 0.42, 0.54); w.room = smoother((s.t - 0.84) / 0.16); }
  if (s.name === "room") w.room = 1;
  if (s.name === "exit") { w.room = 1 - smoother(s.t / 0.2); w.end = smoother((s.t - 0.72) / 0.28); }
  if (s.name === "end") w.end = 1;
  return w;
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
else start();
