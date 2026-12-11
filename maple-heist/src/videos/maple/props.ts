// Hand-built props for the maple heist (no external models): steel syrup drums, the gang's plastic drums, pallets,
// open barrels with a liquid surface, trucks, police cars, a ladder, painted signs and flags.
// Every lit material goes through lam()/twoTone() (bridge shade.ts), so props share the world's two-tone look.
import * as THREE from "three";
import { lam, boxGeo, V } from "../bridge/build";
import { ctex } from "../bridge/paint";
import { NOINK } from "../bridge/ink";
import { BARREL_H, BARREL_R } from "./story";

// ---------------- colours ----------------
export const COL = {
  drum: "#9fb39a",        // sage-painted steel syrup drum
  drumHoop: "#7d9078",
  lid: "#aebfa8",
  gang: "#2f6bd0",        // the gang's blue plastic drums
  pallet: "#c99a5e",
  syrup: new THREE.Color(1.05, 0.42, 0.05), // deep amber, just under the bloom threshold
  water: new THREE.Color(0.42, 0.78, 1.05),
  waterLid: "#5fa9de",
};

// ---------------- geometry ----------------
/** steel drum, closed: lathe profile with two rolling hoops and chime rims, base at y = 0 */
const drumProfile = (r: number, h: number, open: boolean) => {
  const p: [number, number][] = [[0, 0], [r - 0.02, 0], [r, 0.02], [r, 0.3 * h], [r + 0.012, 0.33 * h], [r, 0.36 * h],
    [r, 0.64 * h], [r + 0.012, 0.67 * h], [r, 0.7 * h], [r, h - 0.02], [r + 0.008, h]];
  if (open) p.push([r - 0.025, h], [r - 0.025, 0.03], [0, 0.03]);
  else p.push([r - 0.03, h - 0.01], [r - 0.03, h - 0.025], [0, h - 0.025]);
  return new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 22);
};
export const DRUM_GEO = drumProfile(BARREL_R, BARREL_H, false);
export const OPEN_GEO = drumProfile(BARREL_R, BARREL_H, true);
/** plastic drum: rounded shoulders, two bungs on top */
export const GANG_GEO = (() => {
  const r = 0.29, h = 0.9, p: [number, number][] = [[0, 0], [r - 0.04, 0], [r, 0.05], [r, 0.25], [r - 0.012, 0.28], [r, 0.31], [r, 0.6],
    [r - 0.012, 0.63], [r, 0.66], [r, h - 0.06], [r - 0.05, h], [0, h]];
  return new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 20);
})();
export const PALLET_GEO = (() => {
  const g: THREE.BufferGeometry[] = [];
  for (const z of [-0.55, 0, 0.55]) g.push(new THREE.BoxGeometry(1.2, 0.07, 0.11).translate(0, 0.035, z));
  for (let i = 0; i < 6; i++) g.push(new THREE.BoxGeometry(0.17, 0.035, 1.22).translate(-0.52 + i * 0.208, 0.087, 0));
  return mergeAll(g);
})();
function mergeAll(list: THREE.BufferGeometry[]) {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [];
  for (const g0 of list) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.push(...(g.attributes.position.array as Float32Array)); nor.push(...(g.attributes.normal.array as Float32Array));
    uv.push(...(g.attributes.uv ? (g.attributes.uv.array as Float32Array) : new Float32Array(g.attributes.position.count * 2)));
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return out;
}
export { mergeAll };

// ---------------- materials ----------------
export const M = {
  drum: () => lam("drum", () => ({ color: "#ffffff" })), // instance colour carries the paint
  gang: () => lam("gangDrum", () => ({ color: COL.gang })),
  pallet: () => lam("pallet", () => ({ color: COL.pallet })),
  open: () => lam("openDrum", () => ({ color: COL.drum, side: THREE.DoubleSide })),
  lid: () => lam("drumLid", () => ({ color: COL.lid })),
  dark: () => lam("dark", () => ({ color: "#3a3d46" })),
  rubber: () => lam("rubber", () => ({ color: "#2a2a30" })),
  chrome: () => lam("chrome", () => ({ color: "#c9ccd2" })),
};

/** an open drum with a liquid surface; `level` 0..1, liquid colour switchable (syrup / water / none) */
export class OpenDrum {
  group = new THREE.Group(); body: THREE.Mesh; liquid: THREE.Mesh; liqMat: THREE.MeshBasicMaterial; lid: THREE.Mesh; inner: THREE.Mesh;
  constructor(parent: THREE.Object3D, paint = COL.drum) {
    this.body = new THREE.Mesh(OPEN_GEO, lam("openDrum" + paint, () => ({ color: paint, side: THREE.DoubleSide })));
    this.body.castShadow = true; this.body.receiveShadow = true;
    // dark inside so an empty drum reads as a hollow, not a lit cup
    this.inner = new THREE.Mesh(new THREE.CircleGeometry(BARREL_R - 0.03, 22).rotateX(-Math.PI / 2).translate(0, 0.035, 0), lam("drumInside", () => ({ color: "#3b3a3a" })));
    this.liqMat = new THREE.MeshBasicMaterial({ color: COL.syrup.clone() });
    this.liquid = new THREE.Mesh(new THREE.CircleGeometry(BARREL_R - 0.026, 26).rotateX(-Math.PI / 2), this.liqMat);
    this.lid = new THREE.Mesh(new THREE.CylinderGeometry(BARREL_R + 0.01, BARREL_R + 0.01, 0.03, 24), M.lid());
    this.lid.castShadow = true;
    this.group.add(this.body, this.inner, this.liquid, this.lid);
    parent.add(this.group);
  }
  /** level 0..1; liquid "syrup" | "water"; lid: 0 = on, 1 = flown off (arc up and to the side) */
  set(level: number, liquid: "syrup" | "water", lid: number, lidDir = 1) {
    this.liquid.visible = level > 0.01;
    this.liquid.position.y = 0.04 + level * (BARREL_H - 0.1);
    this.liqMat.color.copy(liquid === "syrup" ? COL.syrup : COL.water);
    this.lid.visible = lid < 0.999;
    const u = lid;
    this.lid.position.set(lidDir * 0.9 * u, BARREL_H + 0.015 + 1.6 * u - 1.4 * u * u, -0.3 * u);
    this.lid.rotation.set(-2.2 * u, 0, lidDir * 1.3 * u);
  }
}

// ---------------- vehicles ----------------
const plate = (w: number, h: number, d: number, col: string, x: number, y: number, z: number, key = col) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam("veh" + key, () => ({ color: col })));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m;
};
const wheel = (x: number, z: number, r = 0.45) => {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.32, 18).rotateZ(Math.PI / 2), M.rubber());
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.45, 0.34, 12).rotateZ(Math.PI / 2), M.chrome());
  t.castShadow = true; g.add(t, hub); g.position.set(x, r, z); return g;
};
/** headlight / lamp glow: an unlit HDR card on the no-ink layer (blooms) */
export const glow = (col: THREE.Color, size: number) => {
  const tex = ctex("glowDot", 128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 6, 64, 64, 64);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,.65)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  s.scale.set(size, size, 1); s.layers.set(NOINK); return s;
};
/** box truck pointing +x (front at +x), base at y = 0; returns the group and its headlight sprites */
export const truck = (cab = "#c8422f", box = "#ece6da") => {
  const g = new THREE.Group();
  g.add(plate(5.6, 2.6, 2.4, box, -1.2, 2.05, 0, "box" + box));
  g.add(plate(5.7, 0.3, 2.2, "#3a3d46", -1.2, 0.65, 0, "chassis"));
  g.add(plate(1.9, 1.7, 2.3, cab, 2.6, 1.55, 0, "cab" + cab));
  g.add(plate(0.9, 0.9, 2.3, cab, 3.3, 1.05, 0, "cab" + cab));
  g.add(plate(0.06, 0.75, 1.9, "#2c3f5e", 3.56, 1.95, 0, "glass"));
  g.add(plate(0.12, 0.35, 2.3, "#8e939c", 3.8, 0.75, 0, "bumper"));
  for (const x of [-3.0, -1.7, 2.7]) for (const z of [-1.05, 1.05]) g.add(wheel(x, z));
  const lights: THREE.Sprite[] = [];
  for (const z of [-0.85, 0.85]) {
    const s = glow(new THREE.Color(3.2, 2.9, 2.2), 1.1); s.position.set(3.9, 1.0, z); g.add(s); lights.push(s);
    const t = glow(new THREE.Color(2.6, 0.3, 0.2), 0.5); t.position.set(-4.05, 0.9, z); g.add(t); lights.push(t);
  }
  return { g, lights };
};
/** police car pointing +x with a light bar; call flash(t) every frame */
export const policeCar = () => {
  const g = new THREE.Group();
  g.add(plate(4.4, 0.8, 1.9, "#f3f1ec", 0, 0.75, 0, "pol"));
  g.add(plate(2.2, 0.65, 1.75, "#f3f1ec", -0.3, 1.45, 0, "pol"));
  g.add(plate(4.45, 0.3, 1.95, "#1f2d55", 0, 0.62, 0, "polStripe"));
  g.add(plate(2.25, 0.5, 1.6, "#2c3f5e", -0.3, 1.48, 0, "glass"));
  for (const x of [-1.4, 1.4]) for (const z of [-0.85, 0.85]) g.add(wheel(x, z, 0.36));
  const red = plate(0.35, 0.16, 0.6, "#c22", -0.3, 1.86, -0.35, "lbR"), blue = plate(0.35, 0.16, 0.6, "#22c", -0.3, 1.86, 0.35, "lbB");
  g.add(red, blue);
  const gr = glow(new THREE.Color(4, 0.4, 0.3), 2.2), gb = glow(new THREE.Color(0.4, 0.8, 4.5), 2.2);
  gr.position.set(-0.3, 1.95, -0.4); gb.position.set(-0.3, 1.95, 0.4); g.add(gr, gb);
  const flash = (t: number, ph = 0) => { const on = Math.floor(t * 5 + ph) % 2 === 0; gr.visible = on; gb.visible = !on; };
  return { g, flash };
};

/** wooden ladder from (x, 0, z0) up to (x, top, z1), rungs every 0.3 m */
export const ladder = (x: number, z0: number, z1: number, top: number) => {
  const g = new THREE.Group(), mat = lam("ladder", () => ({ color: "#d3a35e" }));
  const len = Math.hypot(top, z1 - z0), ang = Math.atan2(z1 - z0, top);
  for (const dx of [-0.24, 0.24]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.06, len, 0.07), mat);
    r.position.set(dx, len / 2, 0); r.castShadow = true; g.add(r);
  }
  for (let y = 0.3; y < len - 0.1; y += 0.3) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.48, 8).rotateZ(Math.PI / 2), mat);
    r.position.set(0, y, 0); r.castShadow = true; g.add(r);
  }
  g.position.set(x, 0, z0); g.rotation.x = ang;
  return g;
};

// ---------------- painted panels ----------------
/** maple leaf path in a 200x200 box (our own simple 11-point leaf) */
export const leafPath = (g: CanvasRenderingContext2D, cx: number, cy: number, s: number) => {
  const P = [[0, -95], [14, -62], [34, -70], [28, -30], [62, -42], [54, -18], [90, -6], [52, 18], [60, 40], [14, 30], [6, 70], [0, 92]]
    .map(([x, y]) => [x * s, y * s]);
  g.beginPath();
  g.moveTo(cx + P[0][0], cy + P[0][1]);
  for (const [x, y] of P.slice(1)) g.lineTo(cx + x, cy + y);
  for (const [x, y] of P.slice(1, -1).reverse()) g.lineTo(cx - x, cy + y);
  g.closePath();
};
/** big round maple-leaf emblem for the warehouse facade (no lettering: the film has no captions or labels) */
export const emblemTex = () => ctex("emblem", 512, 512, (g) => {
  g.fillStyle = "#f6efe0"; g.beginPath(); g.arc(256, 256, 240, 0, 7); g.fill();
  g.lineWidth = 18; g.strokeStyle = "#b8342c"; g.stroke();
  g.fillStyle = "#c8392f"; leafPath(g, 256, 250, 1.9); g.fill();
  g.fillStyle = "#7a3a20"; g.fillRect(250, 400, 12, 60);
});
/** Canada's flag (red bars, white field, red maple leaf) */
export const canadaFlagTex = () => ctex("flagCanada", 512, 256, (g) => {
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, 512, 256);
  g.fillStyle = "#d52b1e"; g.fillRect(0, 0, 128, 256); g.fillRect(384, 0, 128, 256);
  leafPath(g, 256, 128, 1.15); g.fill();
});
export const quickBox = (min: [number, number, number], max: [number, number, number], tile = 0) => boxGeo(V(...min), V(...max), tile);
