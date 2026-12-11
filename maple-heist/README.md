# The Great Maple Syrup Heist — animated Short

A ~63 s vertical (9:16) cartoon short built with the `cartoon-3d-short` skill: flat 2D characters in a 3D toon world
(three.js inside Remotion), ink outlines, lens blur, an original synthesized score and SFX.

- `SCRIPT.md` — fact-checked facts with sources + the voice-over.
- `src/videos/maple/` — the film: `story.ts` (shots, cameras, lens, all keyed to cue words), `world.ts` (sets),
  `cast.ts` (characters), `props.ts` (barrels, trucks, police cars...), `look.ts` (day / night light), `Maple.tsx` (post chain).
  `src/videos/bridge/` is the skill's template (character drawing, ink, lens blur, grade) that the film reuses.
- `audio/heist.py` — score + SFX + mix (`audio/template/` = the skill's synth library).

## Re-timing to a voice
Everything is keyed to cue words, so a new voice re-times the whole film:
1. Put the narration at `voice/voice.wav` and its word timings at `voice/words.json` (`[{word, start, end}]`).
   Without a voice, `python3 tools/cues.py estimate` writes estimated timings (~3.7 words/s).
2. `python3 tools/cues.py` → regenerates `src/videos/maple/cues.ts`.
3. `tools/timing.sh` → `out/timing.json`; then `python3 audio/heist.py` → `audio/mix.wav` (ducks music under the voice).

## Rendering (Linux, software WebGL)
- stills: `COMP=MapleShort node scripts/bridge-stills.mjs out/maple/x_ 43,627,1296 0.5`
- preview: `node scripts/render.mjs out/maple/preview.mp4 0.5 0.5 4`
- final 2K: `node scripts/render.mjs out/maple/video.mp4 1.3333 "" 4`, then
  `ffmpeg -i out/maple/video.mp4 -i audio/mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 256k final.mp4`
Set `REMOTION_TMP` to a roomy folder: every bundle copies `public/` into the temp dir.
