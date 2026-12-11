// The heist's whole world as one three.js scene: the reserve warehouse (inside + outside), the gang's corner, the
// loading dock, a snowy town, a night road, the New Brunswick shed, a kitchen and a courtroom. update(id, f, cam)
// poses everything for shot `id` at frame f (pure function of id + f), like bridge/world.ts.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, house, prop, quad } from "../bridge/build";
import { ctex, rep, cloudHD, roofHD } from "../bridge/paint";
import { TONE, CHAR, twoTone, untone } from "../bridge/shade";
import { NOINK } from "../bridge/ink";
import { Pool, Actor, Fx, Stage } from "../bridge/cast";
import { LIGHTS, LOOK, Light } from "./look";
import { stage, worldFx, waterLevel } from "./cast";
import { CUE } from "./cues";
const camCraneF = Math.round(CUE.thousand * 30) - 8;
import {
  FPS, SHOTS, ShotDef, SetName, camAt, V3, WH, TIER, TIERS, PALLET, BARREL_H, HERO, HERO_TOP, LADDER, CORNER, SIPHON, DOCK, SIDE_DOOR,
  ROAD_Z, DEPOT, KITCHEN, COURT, TOWN, wobble, heroSyrup, lidOff, drumsAt, revealAt, smooth, clamp01,
} from "./story";
import { DRUM_GEO, GANG_GEO, PALLET_GEO, M, COL, OpenDrum, truck, policeCar, ladder, glow, emblemTex, canadaFlagTex } from "./props";

// ---------------- painted surfaces ----------------
const corrugated = (key: string, base: string, dark: string) => ctex(key, 512, 512, (g) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 32) { g.fillStyle = dark; g.fillRect(x, 0, 9, 512); g.fillStyle = "rgba(255,255,255,.16)"; g.fillRect(x + 14, 0, 5, 512); }
});
const concrete = () => ctex("whFloor", 1024, 1024, (g, r) => {
  g.fillStyle = "#c7beac"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "90,80,70" : "255,250,240"},${0.04 + 0.05 * r()})`; const s = 6 + 30 * r(); g.fillRect(r() * 1024, r() * 1024, s, s * 0.6); }
  g.strokeStyle = "rgba(60,50,45,.35)"; g.lineWidth = 3;
  for (let x = 0; x <= 1024; x += 256) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1024); g.stroke(); g.beginPath(); g.moveTo(0, x); g.lineTo(1024, x); g.stroke(); }
});
const snowTex = () => ctex("snow", 1024, 1024, (g, r) => {
  g.fillStyle = "#eef3f9"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${r() < 0.6 ? "170,190,225" : "255,255,255"},${0.06 + 0.08 * r()})`; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 20 + 60 * r(), 6 + 14 * r(), 0, 0, 7); g.fill(); }
});
const asphalt = () => ctex("asphalt", 512, 512, (g, r) => {
  g.fillStyle = "#4a4d57"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "20,20,26" : "140,140,150"},.15)`; g.fillRect(r() * 512, r() * 512, 3, 3); }
  g.fillStyle = "#e8c45a"; for (let x = 0; x < 512; x += 256) g.fillRect(x, 248, 150, 16);
});
const checker = () => ctex("checker", 512, 512, (g) => {
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? "#e9dfc9" : "#6f8fb6"; g.fillRect(x * 64, y * 64, 64, 64); }
});
const panel = () => ctex("woodPanel", 512, 512, (g, r) => {
  g.fillStyle = "#8a5a3c"; g.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 128) { g.fillStyle = "#6e452d"; g.fillRect(x, 0, 6, 512); g.fillStyle = "rgba(255,220,180,.12)"; g.fillRect(x + 12, 30, 100, 452); }
  for (let i = 0; i < 80; i++) { g.strokeStyle = "rgba(60,30,15,.18)"; g.beginPath(); const x = r() * 512; g.moveTo(x, 0); g.bezierCurveTo(x + 10, 170, x - 10, 340, x + 4, 512); g.stroke(); }
});
const kitchenWall = () => ctex("kitchenWall", 512, 512, (g) => {
  g.fillStyle = "#f1d9a8"; g.fillRect(0, 0, 512, 512);
  g.fillStyle = "#e6c88e"; for (let x = 0; x < 512; x += 64) g.fillRect(x, 0, 28, 512);
});

/** horizontal quad facing up at y covering x0..x1, z0..z1 (texture repeats u x v) */
const quadUp = (x0: number, x1: number, z0: number, z1: number, y: number, u = 1, v = 1) =>
  quad(V(x0, y, z1), V(x1, y, z1), V(x1, y, z0), V(x0, y, z0), u, v);

// ---------------- the barrel stacks ----------------
type Block = { hi: THREE.InstancedMesh; lo: THREE.InstancedMesh; pal: THREE.InstancedMesh; lids: THREE.InstancedMesh; c: THREE.Vector3; lidPos: THREE.Vector3[]; seed: number[] };
const SKIP = [[HERO[0], HERO[2]], [HERO[0] + 0.625, HERO[2]], [HERO[0] + 1.25, HERO[2]], [HERO[0] + 0.625, HERO[2] + 0.625]];
const LO_GEO = new THREE.CylinderGeometry(0.29, 0.29, BARREL_H, 10).translate(0, BARREL_H / 2, 0);
const LID_GEO = new THREE.CircleGeometry(0.265, 16).rotateX(-Math.PI / 2);

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
  private sun = new THREE.DirectionalLight("#fff0d6", 2.6);
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private clouds: THREE.Mesh[] = [];
  private cloudMaps: Record<Light, THREE.Texture[]>;
  private sunCache = new Map<number, THREE.Vector3>();
  private blocks: Block[] = [];
  private hero: OpenDrum; private heroPivot = new THREE.Group();
  private neigh: OpenDrum[] = [];
  private siphonDrum: OpenDrum; private gangDrum: THREE.Mesh; private hose: THREE.Mesh; private flow: THREE.Mesh; private flowMap: THREE.Texture;
  private gardenHose: THREE.Mesh; private stream: THREE.Mesh;
  private drums: THREE.InstancedMesh;
  private roadTrucks: { g: THREE.Group; x0: number; v: number; lane: number }[] = [];
  private cops: { g: THREE.Group; flash: (t: number, ph?: number) => void }[] = [];
  private nightLamps: THREE.Object3D[] = [];
  private bars = new THREE.Group();
  private roof = new THREE.Group();
  private frustum = new THREE.Frustum(); private m4 = new THREE.Matrix4(); private sph = new THREE.Sphere(); private v = new THREE.Vector3();
  private lastReveal = -1;

  constructor() {
    const R = this.root;
    // ---- sky + light (as the bridge) ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el)); c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el)); c = mix(c, c4, smoothstep(e.z, e.w, el)); gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    R.add(this.hemi, this.sun, this.sun.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), night: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.night.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60, w = 130 + (i % 4) * 30;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], transparent: true, depthWrite: false, fog: false }));
      m.position.set(Math.cos(a) * d, 110 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1); m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }

    const b = new Batch(), shell = new Batch(), top = new Batch();
    // ---- ground: snow everywhere, the warehouse floor, the road ----
    const snow = lam("snowG", () => ({ map: rep(snowTex(), 1, 1) }));
    b.add(quadUp(-900, 900, -900, 900, 0, 120, 120), snow);
    b.add(quadUp(WH.x0, WH.x1, WH.z0, WH.z1, 0.02, 8, 4), lam("whFloor", () => ({ map: rep(concrete(), 1, 1) })));
    // painted aisle lines
    const yel = lam("aisleLine", () => ({ color: "#e8c45a" }));
    for (const z of [-1.75, 1.75]) b.add(quadUp(WH.x0 + 1, WH.x1 - 1, z - 0.06, z + 0.06, 0.03), yel);
    const road = lam("asphalt", () => ({ map: rep(asphalt(), 1, 1) }));
    b.add(quadUp(-500, 700, ROAD_Z - 4, ROAD_Z + 4, 0.03, 120, 1), road);
    b.add(quadUp(18, 34, ROAD_Z + 4, DOCK.z - 3, 0.025, 2, 4), road); // driveway to the dock
    b.add(quadUp(36, 58, -24, -4, 0.025, 3, 3), road);                 // lot by the side door
    const bank = lam("snowBank", () => ({ color: "#f2f6fb" }));
    for (const s of [-1, 1]) for (let x = -480; x < 690; x += 9) {
      if (s > 0 && x > 14 && x < 38) continue;
      const g = new THREE.SphereGeometry(1, 10, 6); g.scale(4.2 + (x % 3), 0.7, 1.1);
      b.add(g, bank, new THREE.Matrix4().makeTranslation(x, 0, ROAD_Z + s * 5.4));
    }

    // ---- the warehouse shell: no shadows (inside, the light reads as skylights) ----
    const wallIn = lam("whWallIn", () => ({ map: rep(corrugated("corrIn", "#dfd3b8", "#c8b993"), 1, 1) }));
    const wallOut = lam("whWallOut", () => ({ map: rep(corrugated("corrOut", "#b8c7cf", "#93a4ae"), 1, 1) }));
    const t = 0.3;
    for (const [x0, x1, z0, z1] of [[WH.x0, WH.x1, WH.z0 - t, WH.z0], [WH.x0, WH.x1, WH.z1, WH.z1 + t], [WH.x0 - t, WH.x0, WH.z0, WH.z1], [WH.x1, WH.x1 + t, WH.z0, WH.z1]] as const) {
      shell.add(boxGeo(V(x0, 0, z0), V(x1, WH.h, z1), 3), wallOut);
    }
    // inner faces (slightly inset) in the warm interior paint
    shell.add(quad(V(WH.x0, 0, WH.z0 + 0.01), V(WH.x1, 0, WH.z0 + 0.01), V(WH.x1, WH.h, WH.z0 + 0.01), V(WH.x0, WH.h, WH.z0 + 0.01), 26, 2.5), wallIn);
    shell.add(quad(V(WH.x1, 0, WH.z1 - 0.01), V(WH.x0, 0, WH.z1 - 0.01), V(WH.x0, WH.h, WH.z1 - 0.01), V(WH.x1, WH.h, WH.z1 - 0.01), 26, 2.5), wallIn);
    shell.add(quad(V(WH.x0 + 0.01, 0, WH.z1), V(WH.x0 + 0.01, 0, WH.z0), V(WH.x0 + 0.01, WH.h, WH.z0), V(WH.x0 + 0.01, WH.h, WH.z1), 10, 2.5), wallIn);
    shell.add(quad(V(WH.x1 - 0.01, 0, WH.z0), V(WH.x1 - 0.01, 0, WH.z1), V(WH.x1 - 0.01, WH.h, WH.z1), V(WH.x1 - 0.01, WH.h, WH.z0), 10, 2.5), wallIn);
    // low gable roof (ridge along x), dark ceiling inside, steel trusses
    const roofM = lam("whRoof", () => ({ map: roofHD("#8f97a8", true), side: THREE.DoubleSide }));
    const rh = 2.6, o = 0.6;
    top.add(quad(V(WH.x0 - o, WH.h, WH.z0 - o), V(WH.x1 + o, WH.h, WH.z0 - o), V(WH.x1 + o, WH.h + rh, 0), V(WH.x0 - o, WH.h + rh, 0), 20, 5), roofM);
    top.add(quad(V(WH.x1 + o, WH.h, WH.z1 + o), V(WH.x0 - o, WH.h, WH.z1 + o), V(WH.x0 - o, WH.h + rh, 0), V(WH.x1 + o, WH.h + rh, 0), 20, 5), roofM);
    const gableM = lam("gable", () => ({ color: "#b8c7cf" }));
    for (const x of [WH.x0 - t, WH.x1 + t]) {
      const s = x < 0 ? -1 : 1, g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(s < 0 ? [x, WH.h, WH.z1, x, WH.h, WH.z0, x, WH.h + rh, 0] : [x, WH.h, WH.z0, x, WH.h, WH.z1, x, WH.h + rh, 0], 3));
      g.computeVertexNormals(); shell.add(g, gableM);
    }
    const ceil = lam("ceiling", () => ({ color: "#5a5f6e" }));
    top.add(quad(V(WH.x0, WH.h - 0.02, WH.z1), V(WH.x1, WH.h - 0.02, WH.z1), V(WH.x1, WH.h - 0.02, WH.z0), V(WH.x0, WH.h - 0.02, WH.z0)).rotateX(0), ceil);
    const steel = lam("steelBeam", () => ({ color: "#6b7385" }));
    for (let x = WH.x0 + 5; x < WH.x1; x += 10) top.add(boxGeo(V(x - 0.15, WH.h - 0.55, WH.z0), V(x + 0.15, WH.h - 0.05, WH.z1)), steel);
    for (const z of [-8, 0, 8]) top.add(boxGeo(V(WH.x0, WH.h - 0.4, z - 0.1), V(WH.x1, WH.h - 0.1, z + 0.1)), steel);
    // hanging lamps over the aisles (shade + glowing bulb)
    const shadeM = lam("lampShade", () => ({ color: "#4a524f" }));
    for (let x = WH.x0 + 5; x < WH.x1; x += 10) for (const z of [-5.5, 0, 5.5]) {
      top.add(new THREE.ConeGeometry(0.45, 0.35, 14, 1, true).translate(x, WH.h - 1.1, z), shadeM);
      top.add(boxGeo(V(x - 0.015, WH.h - 0.95, z - 0.015), V(x + 0.015, WH.h - 0.05, z + 0.015)), steel);
      const s = glow(new THREE.Color(2.4, 2.1, 1.5), 0.7); s.position.set(x, WH.h - 1.25, z); this.roof.add(s);
    }
    // facade: emblem over the dock, dock platform + doors, side door, windows band
    const emb = new THREE.Mesh(new THREE.CircleGeometry(3.2, 40), new THREE.MeshBasicMaterial({ map: emblemTex(), color: 0xe2e2e2 }));
    emb.position.set(0, 7.0, WH.z0 - t - 0.05); emb.rotation.y = Math.PI; emb.layers.set(NOINK); R.add(emb);
    const embW = emb.clone(); embW.position.set(WH.x0 - t - 0.05, 6.2, 0); embW.rotation.y = -Math.PI / 2; R.add(embW);
    const conc = lam("dockConcrete", () => ({ color: "#b9b2a6" }));
    b.add(boxGeo(V(DOCK.x0, 0, DOCK.z - 2.6), V(DOCK.x1, 1.2, DOCK.z - t)), conc);
    const doorDark = lam("doorDark", () => ({ color: "#2b2a33" })), doorRoll = lam("rollDoor", () => ({ map: rep(corrugated("roll", "#c8a25a", "#a8843f"), 1, 0.3) }));
    [20.5, 25, 29.5].forEach((x, i) => {
      shell.add(boxGeo(V(x - 1.6, 1.2, DOCK.z - t - 0.02), V(x + 1.6, 4.6, DOCK.z - t + 0.02)), i === 1 ? doorDark : doorRoll);
    });
    shell.add(boxGeo(V(WH.x1 + t - 0.02, 0, SIDE_DOOR[2] - 0.6), V(WH.x1 + t + 0.03, 2.3, SIDE_DOOR[2] + 0.6)), lam("sideDoor", () => ({ color: "#3f6fb5" })));
    shell.add(boxGeo(V(WH.x1 + t, 2.4, SIDE_DOOR[2] - 0.9), V(WH.x1 + t + 0.6, 2.55, SIDE_DOOR[2] + 0.9)), steel);
    const lamp = glow(new THREE.Color(2.6, 2.2, 1.5), 0.9); lamp.position.set(WH.x1 + t + 0.3, 2.75, SIDE_DOOR[2]); R.add(lamp); this.nightLamps.push(lamp);
    const win = lam("winBand", () => ({ color: "#6f93b8" }));
    for (const z of [WH.z0 - t - 0.01, WH.z1 + t + 0.01]) for (let x = WH.x0 + 3; x < WH.x1 - 2; x += 4) {
      if (z < 0 && x > 16 && x < 33) continue;
      shell.add(boxGeo(V(x, 5.3, z - 0.02), V(x + 2.4, 6.3, z + 0.02)), win);
    }

    // ---- the stacks: one instanced block per run of pallets (frustum culled), a near (lathe) and far (cylinder) drum ----
    const drumMat = M.drum(), lidMat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
    const bands = [[2.0, 4.5], [6.5, 9.0], [11.0, 13.5]];
    const sage = new THREE.Color(COL.drum), m4 = new THREE.Matrix4();
    for (let k = 0; k < 7; k++) for (const side of [1, -1]) for (const [b0, b1] of bands) {
      const x0 = -38 + k * 10.5, items: THREE.Vector3[] = [], pals: THREE.Vector3[] = [];
      const z0 = side > 0 ? b0 : -b1;
      for (let j = 0; j < 7; j++) for (let r = 0; r < 2; r++) {
        const px = x0 + 0.625 + j * PALLET, pz = z0 + 0.625 + r * PALLET;
        for (let tr = 0; tr < TIERS; tr++) {
          pals.push(V(px, tr * TIER, pz));
          for (const dx of [-0.3125, 0.3125]) for (const dz of [-0.3125, 0.3125]) {
            const bx = px + dx, bz = pz + dz;
            if (tr === TIERS - 1 && SKIP.some(([sx, sz]) => Math.abs(sx - bx) < 0.01 && Math.abs(sz - bz) < 0.01)) continue;
            items.push(V(bx, tr * TIER + 0.12, bz));
          }
        }
      }
      const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Vector3[], cast = true) => {
        const im = new THREE.InstancedMesh(geo, mat, list.length);
        list.forEach((p, i) => { im.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z)); });
        im.castShadow = cast; im.receiveShadow = true; im.computeBoundingSphere(); R.add(im); return im;
      };
      const hi = mk(DRUM_GEO, drumMat, items), lo = mk(LO_GEO, drumMat, items);
      items.forEach((p, i) => { const c = sage.clone().offsetHSL(0, 0, (((p.x * 7.13 + p.z * 3.7 + p.y) % 1) - 0.5) * 0.05); hi.setColorAt(i, c); lo.setColorAt(i, c); });
      const pal = mk(PALLET_GEO, M.pallet(), pals);
      const tops = items.filter((p) => p.y > (TIERS - 1) * TIER);
      const lids = mk(LID_GEO, lidMat, tops.map((p) => V(p.x, p.y + BARREL_H + 0.004, p.z)), false);
      lids.layers.set(NOINK); lids.visible = false;
      tops.forEach((_, i) => lids.setColorAt(i, new THREE.Color(COL.lid)));
      this.blocks.push({ hi, lo, pal, lids, c: V(x0 + 4.4, 2.5, z0 + 1.25), lidPos: tops.map((p) => V(p.x, p.y, p.z)), seed: tops.map((p) => { const v = Math.sin(p.x * 12.9898 + p.z * 78.233) * 43758.5453; return v - Math.floor(v); }) });
    }
    // the wobbly barrel (rocks about a bottom edge) and its neighbours (lids pop in shot 16)
    this.heroPivot.position.set(HERO[0], HERO[1], HERO[2]); R.add(this.heroPivot);
    this.hero = new OpenDrum(this.heroPivot);
    for (const [dx, dz] of [[0.625, 0], [1.25, 0], [0.625, 0.625]]) {
      const d = new OpenDrum(R); d.group.position.set(HERO[0] + dx, HERO[1], HERO[2] + dz); this.neigh.push(d);
    }
    const lad = ladder(LADDER.x, LADDER.z0, LADDER.z1, HERO_TOP); R.add(lad);

    // ---- the gang's corner: their blue drums, a few of ours, the siphon ----
    const slots: THREE.Vector3[] = [];
    for (let r = 0; r < 18; r++) for (let c = 0; c < 7; c++) slots.push(V(CORNER.x1 - 0.35 - c * 0.64, 0.02, CORNER.z0 + 0.4 + r * 0.64));
    slots.sort((a, b2) => a.z - b2.z || b2.x - a.x);
    this.drums = new THREE.InstancedMesh(GANG_GEO, M.gang(), slots.length);
    slots.forEach((p, i) => this.drums.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z)));
    this.drums.castShadow = true; this.drums.receiveShadow = true; this.drums.frustumCulled = false; R.add(this.drums);
    for (const [x, z] of [[34.9, -3.8], [35.55, -3.6], [34.95, -4.45]]) {
      const m = new THREE.Mesh(DRUM_GEO, lam("drumSolo", () => ({ color: COL.drum }))); m.position.set(x, 0.02, z); m.castShadow = true; R.add(m);
    }
    this.siphonDrum = new OpenDrum(R); this.siphonDrum.group.position.set(SIPHON[0], 0.02, SIPHON[2]);
    this.gangDrum = new THREE.Mesh(GANG_GEO, M.gang()); this.gangDrum.position.set(SIPHON[0] + 0.85, 0.02, SIPHON[2] - 0.55); this.gangDrum.castShadow = true; R.add(this.gangDrum);
    const hosePath = new THREE.CatmullRomCurve3([V(SIPHON[0], 0.35, SIPHON[2]), V(SIPHON[0] + 0.05, 1.05, SIPHON[2] - 0.05), V(SIPHON[0] + 0.45, 1.2, SIPHON[2] - 0.3), V(SIPHON[0] + 0.85, 1.02, SIPHON[2] - 0.55), V(SIPHON[0] + 0.85, 0.86, SIPHON[2] - 0.55)]);
    this.hose = new THREE.Mesh(new THREE.TubeGeometry(hosePath, 60, 0.035, 10), new THREE.MeshLambertMaterial({ color: "#d8e6ee", transparent: true, opacity: 0.45, depthWrite: false }));
    this.flowMap = ctex("flowDash", 256, 16, (g) => { g.clearRect(0, 0, 256, 16); g.fillStyle = "#fff"; for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 40, 16); });
    this.flowMap.wrapS = THREE.RepeatWrapping; this.flowMap.repeat.set(6, 1);
    this.flow = new THREE.Mesh(new THREE.TubeGeometry(hosePath, 60, 0.022, 8), new THREE.MeshBasicMaterial({ color: COL.syrup, alphaMap: this.flowMap, alphaTest: 0.5 }));
    this.hose.layers.set(NOINK); R.add(this.hose, this.flow);
    const gPath = new THREE.CatmullRomCurve3([V(SIPHON[0] + 2.5, 2.6, SIPHON[2] + 0.6), V(SIPHON[0] + 1.2, 1.7, SIPHON[2] + 0.4), V(SIPHON[0] + 0.25, 1.32, SIPHON[2] + 0.05), V(SIPHON[0] + 0.05, 1.22, SIPHON[2])]);
    this.gardenHose = new THREE.Mesh(new THREE.TubeGeometry(gPath, 40, 0.03, 8), lam("gardenHose", () => ({ color: "#3f9a4c" })));
    this.stream = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 1, 8).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ color: COL.water, transparent: true, opacity: 0.8 }));
    this.stream.layers.set(NOINK); R.add(this.gardenHose, this.stream);

    // ---- outside: the dock truck, the side-door lot, police cars ----
    const dt = truck("#2f6a43"); dt.g.position.set(25, 0, DOCK.z - 6.9); dt.g.rotation.y = Math.PI / 2; R.add(dt.g);
    for (const [x, z] of [[24.0, -16.9], [24.65, -16.9], [26.4, -17.6]]) {
      const m = new THREE.Mesh(DRUM_GEO, lam("drumSolo", () => ({ color: COL.drum }))); m.position.set(x, 1.2, z); m.castShadow = true; R.add(m);
    }
    for (const [x, z, yaw, ph] of [[48.5, -7.5, -0.5, 0], [51.5, -14.5, 0.4, 0.5]] as const) {
      const c = policeCar(); c.g.position.set(x, 0, z); c.g.rotation.y = yaw; R.add(c.g); this.cops.push({ g: c.g, flash: (tt: number) => c.flash(tt, ph) });
    }
    // ---- the town (shot 2): houses on a grid, a church, the sugar bush ----
    let si = 0;
    for (let gx = -3; gx <= 3; gx++) for (let gz = -3; gz <= 3; gz++) {
      if ((gx + gz) % 3 === 0 && Math.abs(gx) + Math.abs(gz) > 2) continue;
      const x = TOWN[0] + gx * 17 + ((gz * 7) % 4), z = TOWN[2] + gz * 15 + ((gx * 5) % 3);
      house(b, x, z, gz % 2 ? Math.PI : 0, 8 + (si % 3) * 1.5, 7, 6 + (si % 2) * 2.4, si++, 0);
    }
    const church = lam("church", () => ({ color: "#f0e6d4" }));
    b.add(boxGeo(V(TOWN[0] + 58, 0, TOWN[2] - 4), V(TOWN[0] + 66, 9, TOWN[2] + 8), 3), church);
    b.add(boxGeo(V(TOWN[0] + 60.5, 9, TOWN[2] - 4), V(TOWN[0] + 63.5, 15, TOWN[2] - 1), 3), church);
    b.add(new THREE.ConeGeometry(2.4, 7, 4).rotateY(Math.PI / 4).translate(TOWN[0] + 62, 18.5, TOWN[2] - 2.5), lam("steeple", () => ({ color: "#8f97a8" })));
    for (let i = 0; i < 220; i++) {
      const a = i * 2.399, r = 75 + (i % 37) * 2.2 + (i % 5) * 9;
      prop(b, {}, "tree_cone", TOWN[0] + Math.cos(a) * r, 0, TOWN[2] + Math.sin(a) * r * 0.8, 8 + (i % 6) * 1.6);
    }
    // pines around the warehouse and along the road
    for (let i = 0; i < 160; i++) {
      const x = -460 + i * 7.3 + (i % 3) * 2, s = i % 2 ? 1 : -1, z = ROAD_Z + s * (12 + (i % 5) * 4.5);
      if (x > -50 && x < 60 && s > 0) continue;
      prop(b, {}, "tree_cone", x, 0, z, 7 + (i % 4) * 1.8);
    }
    for (let i = 0; i < 40; i++) { const a = 0.15 + i * 0.072; prop(b, {}, "tree_cone", Math.cos(a) * 75, 0, 34 + Math.sin(a) * 30, 9 + (i % 3) * 2); }
    // road: lamp posts (glow at night) + three trucks running east
    for (let x = -60; x < 140; x += 26) {
      b.add(boxGeo(V(x - 0.08, 0, ROAD_Z - 5.3), V(x + 0.08, 6, ROAD_Z - 5.1)), steel);
      const s = glow(new THREE.Color(2.6, 2.1, 1.3), 1.4); s.position.set(x, 6.0, ROAD_Z - 4.6); R.add(s); this.nightLamps.push(s);
    }
    for (const [x0, v, lane] of [[-40, 14, -1.9], [-62, 14, -1.9], [-85, 14, -1.9]] as const) {
      const tr = truck("#c8422f"); R.add(tr.g); this.roadTrucks.push({ g: tr.g, x0, v, lane });
    }
    // ---- New Brunswick: the buyer's shed ----
    house(b, DEPOT[0], DEPOT[2] + 7, 0, 14, 9, 5.5, 5, 0);
    b.add(boxGeo(V(DEPOT[0] - 2.2, 0, DEPOT[2] + 2.45), V(DEPOT[0] + 2.2, 3.4, DEPOT[2] + 2.6)), doorDark);
    const dtr = truck("#3f6fb5"); dtr.g.position.set(DEPOT[0] + 6.5, 0, DEPOT[2] - 2.5); dtr.g.rotation.y = Math.PI; R.add(dtr.g);
    const dl = glow(new THREE.Color(2.6, 2.2, 1.5), 1.0); dl.position.set(DEPOT[0], 3.8, DEPOT[2] + 2.3); R.add(dl); this.nightLamps.push(dl);
    for (const [x, z] of [[DEPOT[0] + 1.6, DEPOT[2] + 0.5], [DEPOT[0] + 2.25, DEPOT[2] + 0.7], [DEPOT[0] + 1.9, DEPOT[2] + 1.3]]) {
      const m = new THREE.Mesh(GANG_GEO, M.gang()); m.position.set(x, 0, z); m.castShadow = true; R.add(m);
    }
    for (let i = 0; i < 30; i++) { const a = 0.15 + i * 0.1; prop(b, {}, "tree_cone", DEPOT[0] + Math.cos(a) * 30, 0, DEPOT[2] + 14 + Math.sin(a) * 16, 8 + (i % 3) * 2); }

    // ---- the kitchen ----
    const [kx, , kz] = KITCHEN, room = new Batch();
    room.add(quadUp(kx - 3, kx + 3, kz - 4, kz + 1.8, 0.02, 6, 6), lam("checker", () => ({ map: rep(checker(), 1, 1) })));
    const kw = lam("kitchenWall", () => ({ map: rep(kitchenWall(), 1, 1) }));
    room.add(boxGeo(V(kx - 3, 0, kz + 1.6), V(kx + 3, 3, kz + 1.8)), kw);
    room.add(boxGeo(V(kx - 3, 0, kz - 4), V(kx - 2.8, 3, kz + 1.8)), kw);
    room.add(boxGeo(V(kx + 2.8, 0, kz - 4), V(kx + 3, 3, kz + 1.8)), kw);
    room.add(boxGeo(V(kx - 2.8, 0, kz + 0.95), V(kx - 0.2, 0.92, kz + 1.6)), lam("cupboard", () => ({ color: "#5aa0b8" })));
    room.add(boxGeo(V(kx - 2.85, 0.92, kz + 0.9), V(kx - 0.15, 0.98, kz + 1.6)), lam("worktop", () => ({ color: "#f4efe4" })));
    const fridgeM = lam("fridge", () => ({ color: "#f4f1ea" }));
    room.add(boxGeo(V(kx + 0.2, 0, kz + 1.38), V(kx + 1.04, 1.85, kz + 1.6)), fridgeM);   // back (against the wall)
    room.add(boxGeo(V(kx + 0.2, 0, kz + 0.85), V(kx + 0.26, 1.85, kz + 1.6)), fridgeM);   // left side
    room.add(boxGeo(V(kx + 0.98, 0, kz + 0.85), V(kx + 1.04, 1.85, kz + 1.6)), fridgeM);  // right side
    room.add(boxGeo(V(kx + 0.2, 1.79, kz + 0.85), V(kx + 1.04, 1.85, kz + 1.6)), fridgeM);
    room.add(boxGeo(V(kx + 0.2, 0, kz + 0.85), V(kx + 1.04, 0.1, kz + 1.6)), fridgeM);
    for (const y of [0.93, 1.33]) room.add(boxGeo(V(kx + 0.26, y, kz + 0.88), V(kx + 0.98, y + 0.025, kz + 1.38)), lam("shelf", () => ({ color: "#cfe3ee" })));
    // door hinged on the front-right edge, swung open toward the lens
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.85, 0.84).translate(0, 0.925, 0.42), fridgeM);
    door.position.set(kx + 1.04, 0, kz + 0.85); door.rotation.y = Math.PI * 0.78; door.castShadow = true; R.add(door);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.68), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 1.13, 1.0) }));
    fl.position.set(kx + 0.62, 0.94, kz + 1.375); fl.rotation.y = Math.PI; fl.layers.set(NOINK); R.add(fl);
    room.build(R, false);

    // ---- the Supreme Court ----
    const [cx, , cz] = COURT, ct = new Batch();
    ct.add(quadUp(cx - 6, cx + 6, cz - 8, cz + 4.4, 0.02, 4, 4), lam("courtFloor", () => ({ map: rep(panel(), 1, 1) })));
    const pnl = lam("courtWall", () => ({ map: rep(panel(), 1, 1) }));
    ct.add(boxGeo(V(cx - 6, 0, cz + 4.2), V(cx + 6, 6, cz + 4.4), 3), pnl);
    ct.add(boxGeo(V(cx - 6, 0, cz - 8), V(cx - 5.8, 6, cz + 4.4), 3), pnl);
    ct.add(boxGeo(V(cx + 5.8, 0, cz - 8), V(cx + 6, 6, cz + 4.4), 3), pnl);
    const bench = lam("bench", () => ({ color: "#6e452d" })), trim = lam("benchTrim", () => ({ color: "#d9b46a" }));
    ct.add(boxGeo(V(cx - 1.8, 0, cz + 2.5), V(cx + 1.8, 1.95, cz + 2.9)), bench);
    ct.add(boxGeo(V(cx - 1.9, 1.95, cz + 2.4), V(cx + 1.9, 2.05, cz + 3.0)), trim);
    ct.add(boxGeo(V(cx - 1.8, 0, cz + 2.9), V(cx + 1.8, 1.05, cz + 4.2)), bench); // platform the judge stands on
    ct.add(boxGeo(V(cx - 2.3, 0, cz - 1.75), V(cx - 0.5, 1.0, cz - 1.6)), bench);  // the dock rail
    ct.build(R, false);
    const seal = new THREE.Mesh(new THREE.CircleGeometry(0.9, 40), new THREE.MeshBasicMaterial({ map: emblemTex(), color: 0xdddddd }));
    seal.position.set(cx, 4.3, cz + 4.18); seal.rotation.y = Math.PI; seal.layers.set(NOINK); R.add(seal);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshBasicMaterial({ map: canadaFlagTex(), side: THREE.DoubleSide, color: 0xe4e4e4 }));
    flag.position.set(cx + 3.3, 3.6, cz + 3.6); flag.rotation.y = Math.PI; flag.layers.set(NOINK); R.add(flag);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 4.2, 8).translate(0, 2.1, 0), trim); pole.position.set(cx + 4.12, 0, cz + 3.6); R.add(pole);
    // the bars that drop in front of the ringleader on "bars"
    const barM = lam("bars", () => ({ color: "#4a4f5c" }));
    for (let i = 0; i < 8; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.7, 8).translate(0, 1.35, 0), barM); r.position.set(cx - 2.25 + i * 0.24, 0, cz - 1.95); r.castShadow = true; this.bars.add(r); }
    for (const y of [0.15, 2.6]) { const r = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.08), barM); r.position.set(cx - 1.41, y, cz - 1.95); this.bars.add(r); }
    R.add(this.bars);

    b.build(R);
    shell.build(R, false);
    top.build(this.roof, false);
    R.add(this.roof);
  }

  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  /** camera-relative sun, frozen per shot (bridge/world.ts shotSun) */
  private shotSun(id: number, s: ShotDef) {
    let v = this.sunCache.get(id);
    if (v) return v;
    const L = LIGHTS[s.light];
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) { const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1; fx += x / n; fz += z / n; }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(s.sunAz ?? L.az), el = THREE.MathUtils.degToRad(s.sunEl ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light], K = LOOK[s.light], set: SetName = s.set;
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.05; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    cam.layers.enable(NOINK);
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    // ---- light rig ----
    const sunDir = this.shotSun(id, s);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    const Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 10, set === "town" || set === "road" ? 160 : 70);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky + fog (interiors get a warm haze instead of the horizon) ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    const inside = set === "in" || set === "kitchen" || set === "court";
    if (inside) { untone(s.light === "night" ? "#1c2546" : "#d9ccb2", this.fog.color); this.fog.near = 16; this.fog.far = s.light === "night" ? 70 : 150; }
    else { untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar; }
    scene.fog = this.fog; scene.background = null;
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i]; m.lookAt(cam.position.x, m.position.y, cam.position.z);
      (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4];
      m.visible = !inside;
    }
    for (const l of this.nightLamps) l.visible = s.light === "night";
    this.roof.visible = !(id === 16 && f >= camCraneF);

    // ---- the stacks: near blocks get the lathe drum, far ones the cheap cylinder; top lids only for the reveal ----
    const reveal = id === 16 ? revealAt(t) : 0;
    for (const bl of this.blocks) {
      const near = bl.c.distanceTo(cam.position) < 24;
      bl.hi.visible = near; bl.lo.visible = !near;
      bl.lids.visible = id === 16 && t > CUE.thousand - 0.2;
    }
    if (id === 16 && Math.abs(reveal - this.lastReveal) > 0.004) {
      this.lastReveal = reveal;
      const R0 = 1.5 + 70 * reveal, wc = new THREE.Color(COL.waterLid), lc = new THREE.Color(COL.lid);
      for (const bl of this.blocks) {
        bl.lidPos.forEach((p, i) => {
          const d = Math.hypot(p.x - HERO[0], p.z - HERO[2]);
          bl.lids.setColorAt(i, bl.seed[i] < 0.42 && d < R0 ? wc : lc);
        });
        if (bl.lids.instanceColor) bl.lids.instanceColor.needsUpdate = true;
      }
    }
    // ---- the hero barrel: rocks about the bottom edge on the side it leans to ----
    const w = id === 15 || id === 19 ? wobble(t) : 0, edge = Math.sign(w || 1) * 0.29;
    this.heroPivot.position.set(HERO[0] + edge, HERO[1], HERO[2]);
    this.heroPivot.rotation.set(0, 0, -w);
    this.hero.group.position.set(-edge, 0, 0);
    const level = id === 1 ? heroSyrup(t) : 0;
    this.hero.set(level, "syrup", lidOff(id, t), 1);
    // neighbours: lids pop on "next" / "held water", full of water
    const pops = [CUE.next, CUE.held, CUE.held + 0.3];
    this.neigh.forEach((d, i) => d.set(0.92, "water", id === 16 ? smooth((t - pops[i] + 0.05) / 0.3) : 0, i % 2 ? -1 : 1));
    // ---- the corner: drums, siphon, water fill ----
    this.drums.count = id === 8 ? drumsAt(t) : id === 7 || id === 11 ? 8 : id === 17 ? 0 : 62;
    const sip = id === 7, fill = id === 11;
    this.siphonDrum.set(sip ? 0.92 - 0.7 * smooth((t - s.a / FPS) / Math.max(0.5, CUE.back1 - s.a / FPS)) : fill ? waterLevel(t) : 0.9,
      fill ? "water" : "syrup", sip && t > CUE.back1 + 0.3 ? 1 - smooth((t - CUE.back1 - 0.3) / 0.35) : 1, 1);
    this.hose.visible = this.flow.visible = sip && t < CUE.back1 + 0.3;
    this.flowMap.offset.x = -t * 1.6;
    this.gardenHose.visible = this.stream.visible = fill;
    if (fill) {
      const top = 0.04 + waterLevel(t) * (BARREL_H - 0.1);
      this.stream.position.set(SIPHON[0] + 0.05, 1.22, SIPHON[2]); this.stream.scale.set(1, 1.22 - top, 1);
    }
    // ---- vehicles ----
    for (const tr of this.roadTrucks) { tr.g.position.set(tr.x0 + tr.v * (t - SHOTS[8].a / FPS), 0, ROAD_Z + tr.lane); tr.g.visible = id === 9; }
    for (const cp of this.cops) { cp.flash(t); cp.g.visible = id === 17; }
    // the bars drop on "bars"
    const bu = clamp01((t - CUE.bars + 0.12) / 0.22);
    this.bars.position.y = id === 18 ? 6.2 * (1 - bu * bu) : 6.2;
    this.bars.visible = id === 18 && t > CUE.bars - 0.4;

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st: Stage = stage(id, t, { pos: cam.position, right, sun: sunDir }, sunDir);
    worldFx(id, t, st);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [ww, hh2, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, ww, hh2, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const fx = this.fx(fi++);
      fx.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      fx.use(!!p.soft);
      fx.mesh.visible = true;
      fx.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) fx.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { fx.mesh.quaternion.copy(cam.quaternion); fx.mesh.rotateZ(p.rot ?? 0); }
      fx.mesh.scale.set(p.w, p.h, 1);
      fused.push(fx);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const fx of fused) fx.bind();
    return focus;
  }
}
void twoTone; void CORNER;
