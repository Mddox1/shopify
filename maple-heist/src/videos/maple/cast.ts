// The heist's cast as lit flat cards (the bridge short's character system: toon.ts drawings, cardShade lighting,
// contact blobs, blinks, reactions 2 f before their word). stage(id, t) lists who is where in shot `id`.
import * as THREE from "three";
import { Pen, bodyFront, bodySide, KID, fxBurst, fxContact, fxShadow, fxRing, fxStars, fxSplash, Outfit, Expr, FrontOpts, SideOpts, SKINS } from "../bridge/toon";
import type { Place, FxPlace, CamInfo, Stage } from "../bridge/cast";
import { CUE } from "./cues";
import { FPS, V3, HERO, HERO_TOP, LADDER, SIPHON, SIDE_DOOR, DEPOT, KITCHEN, COURT, clamp01, smooth, SHOTS, wobble } from "./story";
import type { Light } from "./look";

// ---------------- the cast ----------------
export const RINGLEADER: Outfit = { jacket: "#8a4e2c", pants: "#3b3f52", boots: "#2e2520", hat: "cap", cap: "#2b2a30", moustache: "#3a2618", skin: SKINS[1], build: "stout" };
const THUG_A: Outfit = { jacket: "#3d6a8f", pants: "#33363f", boots: "#2e2520", hat: "cap", cap: "#c8392f", skin: SKINS[0] };
const THUG_B: Outfit = { jacket: "#5f7a3c", pants: "#3b3f52", boots: "#4a3426", hat: "hair", hair: "#3a2a1e", skin: SKINS[3] };
const EXTRA = [
  { jacket: "#6b4a7a", pants: "#3b3f52", boots: "#2e2520", hat: "cap", cap: "#3d3d45", skin: SKINS[2] },
  { jacket: "#9a6a3a", pants: "#33363f", boots: "#2e2520", hat: "hair", hair: "#6a4a2a", skin: SKINS[0] },
  { jacket: "#4a5a6a", pants: "#3b3f52", boots: "#4a3426", hat: "cap", cap: "#2f6a43", skin: SKINS[1] },
  { jacket: "#7a3a3a", pants: "#33363f", boots: "#2e2520", hat: "hair", hair: "#2a1e18", skin: SKINS[3] },
] as Outfit[];
const GUARD: Outfit = { jacket: "#2d3a5a", pants: "#2a2f40", boots: "#1e1e24", hat: "cap", cap: "#2d3a5a", buttons: "#e8c45a", skin: SKINS[2], build: "stout" };
const INSPECTOR: Outfit = { jacket: "#e8b93a", pants: "#3b4a6a", boots: "#4a3426", hat: "cap", cap: "#f4f2ec", belt: null, skin: SKINS[0] };
const COP: Outfit = { jacket: "#1d2742", pants: "#1d2742", boots: "#141418", hat: "cap", cap: "#1d2742", buttons: "#e8c45a", belt: null, skin: SKINS[1] };
const BUYER: Outfit = { jacket: "#6a7a8a", pants: "#3b3f52", boots: "#2e2520", hat: "tophat", skin: SKINS[0] };
const JUDGE: Outfit = { jacket: "#c8392f", pants: "#1b1a22", boots: "#1b1a22", hat: "hair", hair: "#ecebe6", sash: "#f4f2ec", skin: SKINS[0], build: "stout" };

// ---------------- helpers (as bridge/cast.ts) ----------------
const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];
const LEAD = 2 / FPS;
const LID = [0.5, 1, 1, 0.5];
const lidAt = (t: number, i: number) => {
  const f = Math.round(t * FPS);
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13));
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));
const tmp = new THREE.Vector3();
let SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
let LNAME: Light = "day";
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};
type View = { side: boolean; mirror: boolean };
const FRONT: View = { side: false, mirror: false };
/** side view of someone walking along (dx, dz), mirrored so they face their direction on screen */
const sideOf = (cam: CamInfo, dx: number, dz: number): View => ({ side: true, mirror: dx * cam.right.x + dz * cam.right.z < 0 });

let PI = 0;
const person = (cam: CamInfo, o: Outfit, okey: string, x: number, y: number, z: number, view: View, fo: FrontOpts, so: SideOpts = {}, scale = 1): Place => {
  const i = PI++;
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = (okey.length * 7 + okey.charCodeAt(0)) % 7 + 1;
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = view.side ? `S|${okey}|${fkey(s2)}` : `F|${okey}|${fkey(f2)}`;
  void i;
  return { key, x, y, z, scale, mirror, draw: (p) => (view.side ? bodySide(p, o, s2) : bodyFront(p, o, f2)), size: [w, h, k] };
};
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const CONTACT: Record<Light, [number, number, number]> = { day: [0.2, 0.21, 0.33], night: [0.16, 0.17, 0.3] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h;
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c, w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc, w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};
/** expression by cue: [[cue time, expr], ...] (each lands LEAD before its word) */
const exprAt = (t: number, seq: [number, Expr][]) => { let e = seq[0][1]; for (const [c, x] of seq) if (t >= c - LEAD) e = x; return e; };
/** walk phase for a walker at speed v (m/s) with 0.8 m steps */
const walkPh = (t: number, v = 1.4, off = 0) => q(((t * v) / 1.6 + off) % 1, 120);

// ---------------- painted props held by the cast ----------------
const clipboard = (p: Pen) => {
  p.poly([[20, 20], [180, 20], [180, 250], [20, 250]], "#b9875a", 8);
  p.poly([[40, 50], [160, 50], [160, 235], [40, 235]], "#fbf8ef", 0);
  for (let y = 80; y < 220; y += 28) p.stroke([[55, y], [145, y]], 5, "#9aa3b5");
  p.poly([[70, 8], [130, 8], [130, 38], [70, 38]], "#8e939c", 6);
};
const carton = (p: Pen) => {
  p.poly([[40, 70], [160, 70], [160, 280], [40, 280]], "#fbf3dc", 8);
  p.poly([[40, 70], [100, 20], [160, 70]], "#f0e4c0", 8);
  p.ell(100, 180, 42, 42, "#f29a2e", 0);
  p.ell(88, 166, 12, 12, "#ffd27a", 0);
};
const gavelBurst = (out: Stage, t: number, hits: number[], x: number, y: number, z: number, s = 0.9) => {
  for (const th of hits) if (t >= th && t < th + 5 / FPS) {
    const u = (t - th) / (5 / FPS);
    out.fx.push({ key: `burst${q(u, 30)}`, cw: 500, ch: 500, draw: (p) => fxBurst(p, q(u, 30)), x, y, z, w: s, h: s });
  }
};
/** hammer strike 0 raised .. 1 struck: 4 f wind-up, ~7 f held up, a 1-frame strike on the word */
const hammerK = (t: number, hits: number[]) => {
  let k = 1;
  for (const th of hits) { const n = (t - th) * FPS; if (n >= -11 && n < -7) k = Math.min(k, 1 - smooth((n + 11) / 4)); else if (n >= -7 && n < 0) k = 0; }
  return k;
};

// ---------------- per shot ----------------
export const stage = (id: number, t: number, cam: CamInfo, sun: THREE.Vector3): Stage => {
  const out: Stage = { places: [], fx: [] };
  LNAME = SHOTS[id - 1].light; SUN = sun.clone().normalize(); PI = 0;
  const P = (o: Outfit, k: string, x: number, y: number, z: number, v: View, fo: FrontOpts, so: SideOpts = {}, sc = 1, shadow = true) => {
    out.places.push(person(cam, o, k, x, y, z, v, fo, so, sc));
    if (shadow) blob(out, x, y, z, sc);
  };
  switch (id) {
    case 4: { // the night guard, half asleep
      const e = exprAt(t, [[0, "neutral"], [CUE.steady, "whistle"], [CUE.steady + 1.0, "neutral"]]);
      P(GUARD, "guard", -8.2, 0, -0.6, FRONT, { mode: "stand", expr: e, blink: e === "whistle" ? 1 : lidAt(t, 4), headTilt: e === "whistle" ? -6 : 0 });
      break;
    }
    case 5: { // the gang strolls to the door they rented
      const stop = CUE.corner + 0.2;
      const gang: [Outfit, string, number][] = [[RINGLEADER, "ring", 0], [THUG_A, "thugA", 1.3], [THUG_B, "thugB", 2.5]];
      gang.forEach(([o, k, lag], i) => {
        const u = clamp01((Math.min(t, stop) - SHOTS[4].a / FPS + 0.3) / (stop - SHOTS[4].a / FPS));
        const x = 47 - 5.2 * u - lag * 0.55, z = -20 + 8.4 * u + lag * 0.9;
        if (t < stop) P(o, k, x, 0, z, sideOf(cam, -0.55, 0.84), {}, { mode: "march", phase: walkPh(t, 1.3, i * 0.3), stomp: 0.4, stride: 0.8, expr: i ? "smile_closed" : "grin", blink: lidAt(t, 10 + i) });
        else P(o, k, x, 0, z, FRONT, { mode: "stand", expr: i ? "grin" : "smile", look: i === 1 ? -1 : 1, blink: lidAt(t, 10 + i) });
      });
      break;
    }
    case 6: { // night at the dock: the barrels go into the truck
      P(RINGLEADER, "ring", 21.6, 1.2, -17.0, FRONT, { mode: "stand", expr: exprAt(t, [[0, "smile_closed"], [CUE.trucked, "grin"]]), look: 1, blink: lidAt(t, 10) });
      // thug A walks the barrels from the dock door to the truck, again and again
      const k = (t * 0.45) % 1, dir = k < 0.5 ? 1 : -1, u = k < 0.5 ? k * 2 : 2 - k * 2;
      P(THUG_A, "thugA", 23.0 + 3.4 * u, 1.2, -17.3, sideOf(cam, dir, 0), {}, { mode: "march", phase: walkPh(t, 1.4), stomp: 0.3, stride: 0.8, expr: "nervous", blink: lidAt(t, 11) });
      break;
    }
    case 7: { // the siphon: thug B minds the hose
      P(THUG_B, "thugB", SIPHON[0] + 0.9, 0, SIPHON[2] - 0.9, FRONT, { mode: "stand", expr: exprAt(t, [[0, "smile_closed"], [CUE.drums, "grin"], [CUE.back1, "smile_closed"]]), look: -1, blink: lidAt(t, 12) });
      break;
    }
    case 8: { // the corner fills up; the ringleader is delighted
      P(RINGLEADER, "ring", 36.3, 0, -4.6, FRONT, { mode: "stand", expr: exprAt(t, [[0, "smile"], [CUE.more, "grin"], [CUE.dozens, "laugh"]]), look: 1, blink: lidAt(t, 10) });
      break;
    }
    case 10: { // New Brunswick: a quiet buyer
      P(RINGLEADER, "ring", DEPOT[0] - 0.8, 0, DEPOT[2] - 1.1, FRONT, { mode: "stand", expr: "grin", look: 1, blink: lidAt(t, 10) });
      P(BUYER, "buyer", DEPOT[0] + 0.85, 0, DEPOT[2] - 0.6, FRONT, { mode: "stand", expr: exprAt(t, [[0, "neutral"], [CUE.nb, "smile_closed"]]), look: -1, blink: lidAt(t, 20) });
      break;
    }
    case 11: { // water into the returned barrel
      P(THUG_A, "thugA", SIPHON[0] + 0.85, 0, SIPHON[2] + 0.5, FRONT, { mode: "stand", expr: exprAt(t, [[0, "smile_closed"], [CUE.water1, "grin"]]), look: -1, blink: lidAt(t, 11) });
      break;
    }
    case 12: { // the kid, the fridge and the empty carton
      const [kx, , kz] = KITCHEN;
      const e = exprAt(t, [[0, "smile"], [CUE.drink, "lick"], [CUE.carton, "smile_closed"]]);
      P(KID, "kid", kx - 0.15, 0, kz + 0.2, FRONT, { mode: "stand", expr: e, look: 1, blink: lidAt(t, 30) }, {}, 0.78);
      // the carton: in hand for "drink", then back on the fridge shelf for "carton"
      const back = smooth((t - CUE.carton + 0.1) / 0.35);
      const hand: V3 = [kx + 0.12, 0.85, kz + 0.1], shelf: V3 = [kx + 0.62, 0.98, kz + 0.95];
      const pnt = hand.map((v, i) => v + (shelf[i] - v) * back) as V3;
      out.fx.push({ key: "carton", cw: 200, ch: 300, draw: carton, x: pnt[0], y: pnt[1] + 0.05 * Math.sin(back * Math.PI), z: pnt[2], w: 0.14, h: 0.21, rot: 0.25 * (1 - back) });
      break;
    }
    case 13: { // nobody checks: the guard strolls by, waves
      const stop = CUE.nobody;
      if (t < stop - 0.2) P(GUARD, "guard", -14 + 1.2 * (t - SHOTS[12].a / FPS), 0, -0.4, sideOf(cam, 1, 0), {}, { mode: "march", phase: walkPh(t, 1.2), stomp: 0.3, stride: 0.75, expr: "smile_closed", blink: lidAt(t, 4) });
      else P(GUARD, "guard", -11.0, 0, -0.4, FRONT, { mode: "stand", expr: "smile", wave: q(Math.sin(t * 9), 30), blink: lidAt(t, 4) });
      break;
    }
    case 14: { // the inspector climbs to count
      const t0 = SHOTS[13].a / FPS, t1 = CUE.count - 0.35, u = clamp01((t - t0) / (t1 - t0));
      if (t < t1) {
        const y = u * (HERO_TOP - 0.05), z = LADDER.z0 - 0.35 + (LADDER.z1 - LADDER.z0) * u;
        P(INSPECTOR, "insp", LADDER.x, y, z, sideOf(cam, 0, 1), {}, { mode: "march", phase: walkPh(t, 0.9), stomp: 0.2, stride: 0.35, expr: "neutral", blink: lidAt(t, 40) }, 1, false);
      } else {
        P(INSPECTOR, "insp", HERO[0] - 0.62, HERO_TOP, HERO[2] + 0.62, FRONT, { mode: "stand", expr: exprAt(t, [[0, "neutral"], [CUE.count, "stern"]]), look: 1, blink: lidAt(t, 40) }, {}, 1, false);
        out.fx.push({ key: "clipboard", cw: 200, ch: 270, draw: clipboard, x: HERO[0] - 0.4, y: HERO_TOP + 0.95, z: HERO[2] + 0.5, w: 0.26, h: 0.35, rot: 0.15 });
      }
      break;
    }
    case 15: case 16: { // standing on the wobbly barrel; then hops back as the lids pop
      const w = wobble(t), off = id === 16 || t > CUE.empty - 0.1;
      const x = off ? HERO[0] - 0.62 : HERO[0] + Math.sin(w) * 0.9, y = off ? HERO_TOP : HERO_TOP + (Math.cos(w) - 1) * 0.9, z = off ? HERO[2] + 0.62 : HERO[2];
      const e = exprAt(t, [[0, "stern"], [CUE.wobbled, "nervous"], [CUE.empty, "shock"], [CUE.held, "shock"], [CUE.tonnes, "dazed"]]);
      P(INSPECTOR, "insp", x, y, z, FRONT, { mode: "stand", expr: e, tilt: off ? 0 : (-w * 180) / Math.PI, wave: e === "nervous" ? q(Math.sin(t * 14), 30) : undefined, blink: lidAt(t, 40) }, {}, 1, false);
      if (id === 16 && t > CUE.tonnes) { const u = (t * 0.9) % 1; out.fx.push({ key: `stars${q(u, 30)}`, cw: 420, ch: 210, draw: (p) => fxStars(p, q(u, 30)), x, y: y + 2.05, z, w: 0.7, h: 0.35 }); }
      break;
    }
    case 17: { // arrests in the snow
      const line: [Outfit, string][] = [[THUG_A, "thugA"], [EXTRA[0], "x0"], [THUG_B, "thugB"], [EXTRA[1], "x1"], [EXTRA[2], "x2"], [EXTRA[3], "x3"]];
      line.forEach(([o, k], i) => P(o, k, 41.6 + i * 0.95, 0, -9.6 - (i % 2) * 0.35, FRONT, { mode: "stand", expr: (["nervous", "stern", "nervous", "pained", "nervous", "stern"] as Expr[])[i], look: i % 3 - 1, blink: lidAt(t, 50 + i) }));
      P(RINGLEADER, "ring", 43.2, 0, -11.4, FRONT, { mode: "stand", expr: exprAt(t, [[0, "stern"], [CUE.eight, "shock"]]), blink: lidAt(t, 10) });
      P(COP, "copA", 44.3, 0, -11.9, FRONT, { mode: "stand", expr: "stern", look: -1, blink: lidAt(t, 60) });
      P(COP, "copB", 40.2, 0, -12.5, FRONT, { mode: "stand", expr: "stern", look: 1, blink: lidAt(t, 61) });
      break;
    }
    case 18: { // the Supreme Court
      const [cx, , cz] = COURT, hits = [CUE.court + 0.5, CUE.fine, CUE.six];
      P(JUDGE, "judge", cx, 1.05, cz + 3.05, FRONT, { mode: "stand", expr: "stern", prop: ["hammer", q(hammerK(t, hits), 30)], blink: lidAt(t, 70), facing: 1 }, {}, 1, false);
      gavelBurst(out, t, hits, cx + 0.45, 2.05, cz + 2.7);
      P(RINGLEADER, "ring", cx - 1.4, 0, cz - 1.2, FRONT, { mode: "stand", expr: exprAt(t, [[0, "neutral"], [CUE.fine, "nervous"], [CUE.nine, "shock"], [CUE.bars, "dazed"]]), blink: lidAt(t, 10) });
      if (t > CUE.bars) { const u = (t * 0.9) % 1; out.fx.push({ key: `stars${q(u, 30)}`, cw: 420, ch: 210, draw: (p) => fxStars(p, q(u, 30)), x: cx - 1.4, y: 2.25, z: cz - 1.2, w: 0.7, h: 0.35 }); }
      break;
    }
  }
  return out;
};

/** effects that belong to the world (splashes, drips) */
export const worldFx = (id: number, t: number, out: Stage) => {
  const splash = (t0: number, x: number, y: number, z: number, s: number) => {
    const u = (t - t0) / 0.9;
    if (u >= 0 && u < 1) out.fx.push({ key: `splash${q(u, 30)}`, cw: 800, ch: 800, draw: (p) => fxSplash(p, q(u, 30)), x, y, z, w: s, h: s });
  };
  if (id === 16) {
    splash(CUE.next - 0.05, HERO[0] + 0.625, HERO_TOP + 0.35, HERO[2], 1.0);
    splash(CUE.held - 0.05, HERO[0] + 1.25, HERO_TOP + 0.35, HERO[2], 1.0);
    splash(CUE.held + 0.25, HERO[0] + 0.625, HERO_TOP + 0.35, HERO[2] + 0.625, 0.9);
  }
  if (id === 11) {
    const u = (t * 1.6) % 1;
    out.fx.push({ key: `ring${q(u, 30)}`, cw: 600, ch: 600, draw: (p) => fxRing(p, q(u, 30)), x: SIPHON[0], y: 0.06 + waterLevel(t) * 0.78, z: SIPHON[2], w: 0.5, h: 0.5, flat: true });
  }
  if (id === 15 && t > CUE.empty) {
    const u = ((t - CUE.empty) * 1.2) % 1;
    out.fx.push({ key: `ring${q(u, 30)}`, cw: 600, ch: 600, draw: (p) => fxRing(p, q(u, 30)), x: HERO[0], y: HERO[1] + 0.05, z: HERO[2], w: 0.45, h: 0.45, flat: true });
  }
};
/** water level of the barrel being refilled in shot 11 */
export const waterLevel = (t: number) => 0.15 + 0.85 * smooth((t - SHOTS[10].a / FPS) / Math.max(0.5, CUE.trick - SHOTS[10].a / FPS - 0.2));
export type { FxPlace };
void SIDE_DOOR;
