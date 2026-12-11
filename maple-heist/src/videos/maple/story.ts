// "The Great Maple Syrup Heist": timeline, camera and lens. Every shot boundary, camera key and action is keyed to a
// cue word (cues.ts, generated from the voice's word timings by tools/cues.py), so a new voice re-times the film.
// Camera grammar copied from the bridge short (bridge/story.ts): hard cuts on big reframes, smootherstep glides of
// 18-40 f, every hold creeps in, impact kicks flip sign every frame and decay over 7 f, rolls of 4-5 deg.
import { CUE, VOICE_END } from "./cues";
import type { Light } from "./look";

export const FPS = 30;
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
/** frame where a cue's reaction lands: 2 f before the word (reference: reactions land 0-3 f early) */
export const F = (c: number) => Math.max(0, Math.round(c * FPS) - 2);
export const TOTAL = Math.round((VOICE_END + 0.9) * FPS);

// ---------------- places (metres; y up) ----------------
// warehouse: interior x -40..40, z -16..16, walls 7.5 m, five tiers of barrels on pallets (1 m per tier)
export const WH = { x0: -40, x1: 40, z0: -16, z1: 16, h: 7.5 };
export const TIER = 1.0, BARREL_H = 0.88, BARREL_R = 0.29, PALLET = 1.25, TIERS = 5;
/** the wobbly barrel: top tier, front row of the north stack next to the main aisle */
export const HERO: V3 = [-4.9375, (TIERS - 1) * TIER + 0.12, 2.3125];
export const HERO_TOP = HERO[1] + BARREL_H;
export const LADDER = { x: -5.95, z0: 1.15, z1: 1.95 };
/** the gang's rented corner (east end, south side) and their siphon spot */
export const CORNER = { x0: 34.6, x1: 39.6, z0: -15.6, z1: -3 };
export const SIPHON: V3 = [36.4, 0, -5.2];
export const DOCK = { x0: 18, x1: 32, z: -16 };
export const SIDE_DOOR: V3 = [WH.x1, 0, -10];
export const ROAD_Z = -62;
export const DEPOT: V3 = [420, 0, -80];
export const KITCHEN: V3 = [300, 0, 300];
export const COURT: V3 = [-300, 0, 300];
export const TOWN: V3 = [-150, 0, -150];

// ---------------- shots ----------------
export type SetName = "in" | "out" | "town" | "road" | "depot" | "kitchen" | "court";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: SetName; sunAz?: number; sunEl?: number };
const cut = (c: number) => Math.max(0, Math.round(c * FPS) - 4);
const B = [
  0, cut(CUE.quebec), cut(CUE.reserve), cut(CUE.sixteen), cut(CUE.y2011), cut(CUE.night), cut(CUE.emptied), cut(CUE.more),
  cut(CUE.year), cut(CUE.sold), cut(CUE.every), cut(CUE.trick), cut(CUE.floor), cut(CUE.unluckily), cut(CUE.wobbled),
  cut(CUE.next), cut(CUE.police), cut(CUE.tenyears), cut(CUE.all), TOTAL,
];
const SET: [Light, SetName][] = [
  ["day", "in"], ["day", "town"], ["day", "out"], ["day", "in"], ["day", "out"], ["night", "out"], ["night", "in"], ["night", "in"],
  ["night", "road"], ["night", "depot"], ["night", "in"], ["day", "kitchen"], ["day", "in"], ["day", "in"], ["day", "in"],
  ["day", "in"], ["night", "out"], ["day", "court"], ["day", "in"],
];
export const SHOTS: ShotDef[] = SET.map(([light, set], i) => ({ id: i + 1, a: B[i], b: B[i + 1], light, set }));
/** crossfades at place / time changes (frames); a white 4-frame flash after the hook */
export const XFADE: Record<number, number> = { 6: 8, 9: 8, 12: 8, 13: 8, 17: 8, 18: 8, 19: 8 };
export const FLASH_AT = B[1];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- story state (pure functions of time) ----------------
const T = (f: number) => f / FPS;
/** wobble angle of the hero barrel (radians about its base edge): rocks on "wobbled", settles, in shots 15 and 19 */
export const wobble = (t: number) => {
  const w = (t0: number, amp: number) => { const u = t - t0; return u < 0 ? 0 : amp * Math.exp(-u * 2.2) * Math.sin(u * 13); };
  return w(CUE.wobbled - 0.05, 0.2) + w(CUE.wobbly - 0.05, 0.16) + (t > CUE.all - 0.4 ? 0.025 * Math.sin(t * 7) : 0);
};
/** syrup level in the hero barrel (0 empty .. 1 full) as the hook drains it on "Stolen" */
export const heroSyrup = (t: number) => 1 - smooth((t - CUE.stolen + 0.05) / 0.55);
/** lid of the hero barrel: 0 on, 1 off (hook: off from the start; shot 15: pops on "empty") */
export const lidOff = (id: number, t: number) => (id === 1 ? 1 : id === 15 || id === 16 ? smooth((t - CUE.empty + 0.08) / 0.25) : 0);
/** how many blue drums stand in the gang's corner (shot 8 escalation: a few, then more, then dozens) */
export const drumsAt = (t: number) => (t < CUE.more ? 4 : t < CUE.dozens - 0.3 ? 12 : t < CUE.dozens + 0.15 ? 12 + Math.floor(clamp01((t - CUE.dozens + 0.3) / 0.45) * 50) : 62);
/** tampered barrels revealed (0..1 of the reveal wave across the warehouse) in shot 16 */
export const revealAt = (t: number) => clamp01((t - CUE.thousand + 0.1) / 2.0);

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
const mixCam = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mixCam(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
/** push-in factor since f0 (~rate per frame), with a punch for n frames */
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });
const rolled = (s: (f: number) => Shot, roll: number) => (f: number): Shot => ({ ...s(f), roll });

const [hx, hy, hz] = HERO;
const sh = (id: number) => SHOTS[id - 1];
// 1 hook: looking down into the open hero barrel (syrup glows), punch on "Stolen" as it drains
const C1a = (f: number) => dolly([hx + 0.45, HERO_TOP + 1.05, hz - 0.95], [hx, HERO_TOP - 0.15, hz], pushK(f, 0, 0.0025), { fov: 38, roll: 0.03 });
const C1b = (f: number) => dolly([hx + 0.2, HERO_TOP + 0.75, hz - 0.55], [hx, HERO_TOP - 0.3, hz], pushK(f, F(CUE.stolen), 0.002, 0.006, 30), { fov: 36, roll: -0.04 });
// 2 aerial of a snowy Quebec town and the sugar bush
const C2a = (f: number) => zoom([TOWN[0] - 70, 55, TOWN[2] - 90], [TOWN[0] + 10, 2, TOWN[2] + 10], 44, pushK(f, sh(2).a, 0.0018));
// 3 the reserve warehouse from the road, then closer on "giant"
const C3a = (f: number) => dolly([-36, 7.5, -50], [6, 4.5, -12], pushK(f, sh(3).a, 0.002), { fov: 46 });
const C3b = (f: number) => dolly([-12, 1.6, -30], [8, 8.5, -14], pushK(f, F(CUE.giant), 0.0018, 0.005, 30), { fov: 54, roll: 0.035 });
// 4 inside: down the main aisle between the stacks ("stacked to the ceiling" tilts up), the guard yawns
const C4a = (f: number) => dolly([-31, 1.7, -0.7], [-6, 2.2, 0.6], pushK(f, sh(4).a, 0.003), { fov: 46 });
const C4b = (f: number) => dolly([-17, 0.6, -0.9], [-12, 4.2, 4.0], pushK(f, F(CUE.ceiling), 0.0025), { fov: 48, roll: -0.04 });
const C4c = (f: number) => dolly([-11.5, 1.75, -3.2], [-8.2, 1.6, -0.6], pushK(f, F(CUE.steady), 0.003), { fov: 38 });
// 5 day: the gang strolls up to the side door they rented
const C5a = (f: number) => dolly([54, 1.75, -18], [40.5, 1.6, -11], pushK(f, sh(5).a, 0.0025), { fov: 40 });
const C5b = (f: number) => dolly([47, 1.6, -13.5], [40.6, 1.55, -10.6], pushK(f, F(CUE.corner), 0.002, 0.005, 28), { fov: 38, roll: 0.04 });
// 6 night: the loading dock, barrels going into the truck
const C6a = (f: number) => dolly([11, 2.4, -31], [24, 1.6, -19], pushK(f, sh(6).a, 0.0025), { fov: 42 });
const C6b = (f: number) => dolly([18.5, 1.9, -25], [24.5, 1.7, -18.5], pushK(f, F(CUE.trucked) + 20, 0.002), { fov: 40, roll: -0.035 });
// 7 night, the corner: the siphon hose from their barrel to the gang's drum
const C7a = (f: number) => dolly([SIPHON[0] - 2.6, 1.35, SIPHON[2] + 2.4], [SIPHON[0] + 0.2, 0.75, SIPHON[2] - 0.2], pushK(f, sh(7).a, 0.003), { fov: 40 });
const C7b = (f: number) => dolly([SIPHON[0] - 1.4, 1.0, SIPHON[2] + 1.6], [SIPHON[0] + 0.4, 0.8, SIPHON[2] - 0.4], pushK(f, F(CUE.back1), 0.0025), { fov: 38, roll: 0.035 });
// 8 the corner fills with drums: a few, more, dozens (cuts on each beat)
const C8a = (f: number) => dolly([34.3, 2.6, 1.0], [37.2, 0.7, -8.5], pushK(f, sh(8).a, 0.003), { fov: 42 });
const C8b = (f: number) => dolly([34.2, 3.2, 1.4], [37.2, 0.6, -9.5], pushK(f, F(CUE.more) , 0.003), { fov: 46, roll: -0.04 });
const C8c = (f: number) => dolly([34.4, 5.0, 3.4], [37.2, 0.4, -9.5], pushK(f, F(CUE.dozens), 0.002, 0.006, 30), { fov: 50 });
// 9 night road: the trucks run east past the lens
const C9a = (f: number) => dolly([6, 1.5, ROAD_Z + 4.6], [-25, 1.8, ROAD_Z - 1], pushK(f, sh(9).a, 0.002), { fov: 44 });
const C9b = (f: number) => dolly([-8, 10, ROAD_Z - 20], [22, 0.5, ROAD_Z], pushK(f, F(CUE.flowed), 0.0018), { fov: 46, roll: 0.03 });
// 10 New Brunswick: the quiet buyer's shed
const C10a = (f: number) => dolly([DEPOT[0] - 9, 2.0, DEPOT[2] - 9], [DEPOT[0], 1.6, DEPOT[2] + 1], pushK(f, sh(10).a, 0.0025), { fov: 42 });
const C10b = (f: number) => dolly([DEPOT[0] - 3.8, 1.65, DEPOT[2] - 3.4], [DEPOT[0] + 0.2, 1.4, DEPOT[2] + 0.2], pushK(f, F(CUE.nb), 0.002, 0.005, 26), { fov: 40, roll: 0.035 });
// 11 night: water into a returned barrel
const C11a = (f: number) => dolly([SIPHON[0] - 2.0, 1.55, SIPHON[2] + 1.9], [SIPHON[0] + 0.1, 0.95, SIPHON[2] - 0.1], pushK(f, sh(11).a, 0.0025), { fov: 40 });
const C11b = (f: number) => dolly([SIPHON[0] - 0.7, 1.75, SIPHON[2] + 0.75], [SIPHON[0], 0.85, SIPHON[2]], pushK(f, F(CUE.water1), 0.002, 0.006, 30), { fov: 38, roll: -0.04 });
// 12 kitchen: the kid at the fridge
const [kx, , kz] = KITCHEN;
const C12a = (f: number) => dolly([kx - 1.2, 1.25, kz - 3.9], [kx + 0.25, 1.05, kz + 0.6], pushK(f, sh(12).a, 0.0025), { fov: 40 });
const C12b = (f: number) => dolly([kx - 0.4, 1.2, kz - 2.6], [kx + 0.45, 1.1, kz + 0.9], pushK(f, F(CUE.carton), 0.002, 0.005, 28), { fov: 38, roll: 0.04 });
// 13 the stacks look perfect from the floor; nobody checks
const C13a = (f: number) => dolly([-20, 0.55, -1.2], [-10, 3.6, 3.2], pushK(f, sh(13).a, 0.0025), { fov: 50, roll: 0.03 });
const C13b = (f: number) => dolly([-14.5, 1.7, -3.6], [-11, 1.5, -0.4], pushK(f, F(CUE.nobody), 0.0025), { fov: 40 });
// 14 the inspector climbs the ladder to count
const C14a = (f: number) => dolly([LADDER.x - 3.2, 1.6, -2.4], [LADDER.x + 0.2, 2.6, LADDER.z0 + 0.3], pushK(f, sh(14).a, 0.0025), { fov: 46 });
const C14b = (f: number) => dolly([LADDER.x - 2.2, HERO_TOP + 0.9, -1.0], [hx - 0.4, HERO_TOP + 0.9, hz + 0.3], pushK(f, F(CUE.count) - 10, 0.0025), { fov: 42, roll: -0.03 });
// 15 the wobble (kick), then down into the empty barrel
const C15a = (f: number) => dolly([hx + 2.4, HERO_TOP + 1.25, hz - 2.6], [hx - 0.2, HERO_TOP + 0.75, hz + 0.3], pushK(f, sh(15).a, 0.003, 0.006, 24), { fov: 40 });
const C15b = (f: number) => dolly([hx + 0.12, HERO_TOP + 1.25, hz - 0.35], [hx, HERO[1] + 0.1, hz], pushK(f, F(CUE.empty) + 4, 0.002), { fov: 40, roll: 0.04 });
// 16 the next barrels hold water, then crane up and back over the warehouse as the tampered ones light up
const C16a = (f: number) => dolly([hx + 2.2, HERO_TOP + 0.9, hz - 1.4], [hx + 0.9, HERO_TOP - 0.1, hz + 0.8], pushK(f, sh(16).a, 0.0025), { fov: 42 });
const CRANE = (f: number): Shot => {
  const u = glide((f - F(CUE.thousand) + 6) / 70);
  const a: V3 = [hx + 2.2, HERO_TOP + 0.9, hz - 1.4], b: V3 = [hx + 5, 19, -15];
  return { pos: a.map((v, i) => v + (b[i] - v) * u) as V3, look: [hx + (2 - hx) * u * 0.6, HERO_TOP - 0.1 - 3 * u, hz + 0.8 + 5 * u], fov: 42 + 10 * u, roll: 0 };
};
const C16c = (f: number) => dolly([hx + 5, 19, -15], [hx + 0.8, 1.5, hz + 5.8], pushK(f, F(CUE.tonnes), 0.0015), { fov: 52 });
// 17 night: police lights at the side door, the gang in a line; then the ringleader
const C17a = (f: number) => dolly([53, 2.0, -21], [43, 1.4, -10.5], pushK(f, sh(17).a, 0.0025), { fov: 44 });
const C17b = (f: number) => dolly([45.4, 1.65, -14.4], [43.2, 1.55, -11.6], pushK(f, F(CUE.ringleader), 0.0025, 0.006, 26), { fov: 38, roll: -0.04 });
// 18 the Supreme Court: the judge, the fine, the bars
const [cx, , cz] = COURT;
const C18a = (f: number) => dolly([cx - 4.5, 1.9, cz - 5.5], [cx + 0.4, 1.9, cz + 2.8], pushK(f, sh(18).a, 0.0025), { fov: 44 });
const C18b = (f: number) => dolly([cx + 0.1, 2.3, cz - 0.2], [cx, 2.35, cz + 3.4], pushK(f, F(CUE.court) + 10, 0.0025), { fov: 40, roll: 0.035 });
const C18c = (f: number) => dolly([cx - 1.7, 1.55, cz - 4.2], [cx - 1.4, 1.5, cz - 1.2], pushK(f, F(CUE.nine), 0.0025, 0.006, 30), { fov: 38 });
// 19 loop: the wobbly barrel up on the stack, pushing in until the framing matches the first frame of the film
const C19a = (f: number) => dolly([hx + 3.2, HERO_TOP + 1.6, hz - 3.6], [hx, HERO_TOP - 0.15, hz], pushK(f, sh(19).a, 0.003), { fov: 40 });
const LOOP0 = C1a(0);

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: C1a }, { f: F(CUE.stolen) - 12, dur: 24, s: C1b }],
  2: [{ f: sh(2).a, s: C2a }],
  3: [{ f: sh(3).a, s: C3a }, { f: F(CUE.giant), cut: true, s: C3b }],
  4: [{ f: sh(4).a, s: C4a }, { f: F(CUE.ceiling) - 14, dur: 30, s: C4b }, { f: F(CUE.steady) - 6, cut: true, s: C4c }],
  5: [{ f: sh(5).a, s: C5a }, { f: F(CUE.corner) - 12, dur: 26, s: C5b }],
  6: [{ f: sh(6).a, s: C6a }, { f: F(CUE.trucked) + 20, cut: true, s: C6b }],
  7: [{ f: sh(7).a, s: C7a }, { f: F(CUE.back1) - 12, dur: 26, s: C7b }],
  8: [{ f: sh(8).a, s: C8a }, { f: F(CUE.more), cut: true, s: C8b }, { f: F(CUE.dozens), cut: true, s: C8c }],
  9: [{ f: sh(9).a, s: C9a }, { f: F(CUE.flowed), cut: true, s: C9b }],
  10: [{ f: sh(10).a, s: C10a }, { f: F(CUE.nb) - 12, dur: 26, s: C10b }],
  11: [{ f: sh(11).a, s: C11a }, { f: F(CUE.water1) - 14, dur: 28, s: C11b }],
  12: [{ f: sh(12).a, s: C12a }, { f: F(CUE.carton) - 12, dur: 26, s: C12b }],
  13: [{ f: sh(13).a, s: C13a }, { f: F(CUE.nobody) - 4, cut: true, s: C13b }],
  14: [{ f: sh(14).a, s: C14a }, { f: F(CUE.count) - 10, cut: true, s: C14b }],
  15: [{ f: sh(15).a, s: C15a }, { f: F(CUE.empty) + 4, cut: true, s: C15b }],
  16: [{ f: sh(16).a, s: C16a }, { f: F(CUE.thousand) - 6, cut: true, s: CRANE }, { f: F(CUE.tonnes), cut: true, s: C16c }],
  17: [{ f: sh(17).a, s: C17a }, { f: F(CUE.ringleader), cut: true, s: C17b }],
  18: [{ f: sh(18).a, s: C18a }, { f: F(CUE.court) + 10, cut: true, s: C18b }, { f: F(CUE.nine), cut: true, s: C18c }],
  19: [{ f: sh(19).a, s: C19a }, { f: TOTAL - 46, dur: 40, s: () => ({ pos: LOOP0.pos, look: LOOP0.look, fov: LOOP0.fov, roll: LOOP0.roll }) }],
};
void rolled; void T;

// impact kicks: [time s, gain]
const KICKS: [number, number][] = [[CUE.stolen, 0.6], [CUE.wobbled, 1.2], [CUE.empty, 0.8], [CUE.dozens, 0.6], [CUE.bars, 1.4], [CUE.fine + 0.1, 0.5]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(f / FPS);
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};

// ---------------- lens ----------------
/** blur-disc radius in px at 1080 for infinity, per shot (0 = sharp); focus = camera look point unless given */
export type Dof = { f: number; cInf: number; focus?: () => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 15 },
  { f: SHOTS[1].a, cInf: 0 }, // aerial
  { f: SHOTS[2].a, cInf: 0 }, // warehouse exterior
  { f: SHOTS[3].a, cInf: 6 }, // aisle
  { f: F(CUE.steady) - 6, cInf: 12 }, // guard MS
  { f: SHOTS[4].a, cInf: 8 }, // gang at the door
  { f: SHOTS[5].a, cInf: 6 }, // dock
  { f: SHOTS[6].a, cInf: 13 }, // siphon CU
  { f: SHOTS[7].a, cInf: 7 }, // corner
  { f: SHOTS[8].a, cInf: 0 }, // road
  { f: SHOTS[9].a, cInf: 9 }, // depot
  { f: SHOTS[10].a, cInf: 13 }, // water CU
  { f: SHOTS[11].a, cInf: 10 }, // kitchen
  { f: SHOTS[12].a, cInf: 5 }, // stacks
  { f: F(CUE.nobody) - 4, cInf: 11 }, // guard
  { f: SHOTS[13].a, cInf: 8 }, // ladder
  { f: SHOTS[14].a, cInf: 12 }, // wobble
  { f: F(CUE.empty) + 4, cInf: 14 }, // into the barrel
  { f: SHOTS[15].a, cInf: 12 }, // water lids
  { f: F(CUE.thousand) - 6, cInf: 0 }, // crane
  { f: SHOTS[16].a, cInf: 8 }, // police
  { f: F(CUE.ringleader), cInf: 12 },
  { f: SHOTS[17].a, cInf: 7 }, // court
  { f: F(CUE.nine), cInf: 12 },
  { f: SHOTS[18].a, cInf: 10 }, // loop
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  return { cInf: DOF[i].cInf, focus: DOF[i].focus ? (_f: number) => DOF[i].focus!() : undefined };
};
