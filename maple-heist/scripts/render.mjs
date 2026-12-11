// usage: node scripts/render.mjs <out.mp4> [scale=1] [dpr] [concurrency=1 (higher tears frames under swangle)] [frames a-b]
// renders MapleShort with the preinstalled Chromium + software WebGL (swangle); prints progress every ~5 %
import fs from "node:fs";
import path from "node:path";
if (process.env.REMOTION_TMP) { fs.mkdirSync(process.env.REMOTION_TMP, { recursive: true }); process.env.TEMP = process.env.TMP = process.env.TMPDIR = process.env.REMOTION_TMP; }
const { bundle } = await import("@remotion/bundler");
const { renderMedia, selectComposition } = await import("@remotion/renderer");
const [out, scale = "1", dpr, conc = "1", range] = process.argv.slice(2);
const browserExecutable = process.env.CHROME || "/opt/pw-browsers/chromium";
const chromiumOptions = { gl: process.env.GL || "swangle" };
const inputProps = dpr ? { post: { dpr: Number(dpr) } } : {};
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public") });
const composition = await selectComposition({ serveUrl, id: process.env.COMP || "MapleShort", browserExecutable, chromiumOptions, inputProps });
let last = -1; const t0 = Date.now();
await renderMedia({
  composition, serveUrl, codec: "h264", crf: Number(process.env.CRF || 18), outputLocation: out, scale: scale.includes("/") ? Number(scale.split("/")[0]) / Number(scale.split("/")[1]) : Number(scale), inputProps,
  browserExecutable, chromiumOptions, concurrency: Number(conc), timeoutInMilliseconds: 240000,
  ...(range ? { frameRange: range.split("-").map(Number) } : {}),
  onProgress: ({ progress, renderedFrames }) => {
    const p = Math.floor(progress * 20);
    if (p !== last) { last = p; console.log(`${(progress * 100).toFixed(0)}% frames ${renderedFrames} ${((Date.now() - t0) / 60000).toFixed(1)} min`); }
  },
});
console.log("done", out, ((Date.now() - t0) / 60000).toFixed(1), "min");
