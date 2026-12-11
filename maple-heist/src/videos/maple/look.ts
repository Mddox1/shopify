// Light presets for the maple heist: a crisp Quebec winter day (also used inside the warehouse, where the roof does not
// cast shadows: the light reads as big skylights) and a blue moonlit night for the thefts and the arrests.
// Same fields as the bridge presets (bridge/lights.ts), so shade.ts / cardshade.ts read them unchanged.
import { LIGHTS as BL, LOOK as BK, LightPreset, WorldLook } from "../bridge/lights";
import { GRADES as BG, GradeParams, GradeEffect } from "../bridge/grade";

export type Light = "day" | "night";

export const LIGHTS: Record<Light, LightPreset> = {
  day: {
    ...BL.day,
    az: 70, el: 40,
    lit: [1.52, 1.48, 1.38], shade: [0.3, 0.31, 0.4], lift: [0.05, 0.065, 0.12],
    top: "#3d7fd6", hor: "#cfe0f2", fog: "#d3e2f2", fogNear: 40, fogFar: 420,
  },
  night: {
    ...BL.day,
    az: 120, el: 34,
    lit: [0.62, 0.74, 1.12], shade: [0.11, 0.12, 0.26], lift: [0.03, 0.04, 0.1], lambert: 0.35, sideK: 0.82, term: 0.15,
    charTint: [0.66, 0.74, 0.98], charShade: 0.84, charGrad: 0.09, bodyGrad: 0.25, sideTint: [0.8, 0.84, 1.0],
    blob: [0.5, 0.52, 0.7], actorShadow: false,
    top: "#0d1838", hor: "#2c3f72", skyCurve: [0.0, 0.5, 0.6], fog: "#26365f", fogNear: 25, fogFar: 260, sunDisc: "#000000",
    sunCol: "#b9c8ff", sunI: 1.6, sky: "#5a6ca8", ground: "#2a2a44", hemiI: 0.35,
  },
};

export const LOOK: Record<Light, WorldLook> = {
  day: {
    ...BK.day,
    sky: { c: ["#d3e2f2", "#b4cfee", "#7fb0e6", "#5b95dc", "#3a78cf"], e: [0, 3, 8, 16, 40] },
    cloud: { lit: "#fdfcf8", mid: "#e5e9f4", shade: "#c8d0ea" },
    sat: 1.05,
  },
  night: {
    ...BK.day,
    sky: { c: ["#2c3f72", "#22335f", "#18264c", "#111c3c", "#0b1430"], e: [0, 3, 8, 16, 40] },
    cloud: { lit: "#5d6c9c", mid: "#46557f", shade: "#323e62" },
    bounce: [0, 0, 0.02],
    sat: 1.0,
  },
};

export const GRADE_NIGHT: GradeParams = {
  ky: [0, 0.085, 0.235, 0.52, 0.79, 0.93, 1],
  sat: [1.0, 1.08, 1.1],
  tintS: [0.03, -0.004], tintM: [0.012, 0], tintH: [-0.01, 0.006],
  vig: [0.24, 0.38],
};
export const GRADES: Record<Light, GradeParams> = { day: BG.day, night: GRADE_NIGHT };
export function gradeFor(fx: GradeEffect, light: Light) {
  const tag = fx as unknown as { _light?: string };
  if (tag._light !== light) { fx.set(GRADES[light]); tag._light = light; }
  fx.amount = 1;
}
