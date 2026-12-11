#!/bin/sh
# dump the picture timing (cues, shots, total) to out/timing.json for the sound scripts
set -e
cd "$(dirname "$0")/.."
npx esbuild src/videos/maple/story.ts --bundle --format=esm --platform=node --outfile=out/.story.mjs --log-level=warning
node -e "import('./out/.story.mjs').then(async m=>{const c=await import('./out/.story.mjs');const fs=await import('node:fs');const cues=(await import('./out/.story.mjs'));
const src=fs.readFileSync('src/videos/maple/cues.ts','utf8');const CUE=Object.fromEntries([...src.matchAll(/(\w+): ([\d.]+)/g)].map(x=>[x[1],+x[2]]));
fs.writeFileSync('out/timing.json',JSON.stringify({fps:m.FPS,total:m.TOTAL,flash:m.FLASH_AT,cue:CUE,shots:m.SHOTS.map(s=>({id:s.id,a:s.a,b:s.b,light:s.light,set:s.set}))},null,1));console.log('timing: total',m.TOTAL)})"
