#!/usr/bin/env bash
# Render the film in N parallel processes (one browser each; tabs sharing one browser tear frames
# under software GL), then join the chunks and add audio/mix.wav.
# usage: tools/render_split.sh <out.mp4> [scale=4/3] [procs=4]
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=$1; SCALE=${2:-4/3}; P=${3:-4}
TOTAL=$(python3 -c "import json;print(json.load(open('out/timing.json'))['total'])")
D=out/maple/chunks; rm -rf "$D"; mkdir -p "$D"
per=$(( (TOTAL + P - 1) / P ))
for ((i = 0; i < P; i++)); do
  a=$((i * per)); b=$(( (i + 1) * per - 1 )); (( b > TOTAL - 1 )) && b=$((TOTAL - 1))
  CRF=${CRF:-16} node scripts/render.mjs "$D/c$i.mp4" "$SCALE" "" 1 "$a-$b" > "$D/c$i.log" 2>&1 &
done
wait
for ((i = 0; i < P; i++)); do grep -q "^done" "$D/c$i.log" || { echo "chunk $i failed"; tail -5 "$D/c$i.log"; exit 1; }; echo "file 'c$i.mp4'"; done > "$D/list.txt"
ffmpeg -v error -y -f concat -safe 0 -i "$D/list.txt" -c copy "$D/silent.mp4"
ffmpeg -v error -y -i "$D/silent.mp4" -i audio/mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 256k -shortest "$OUT"
echo "wrote $OUT"
