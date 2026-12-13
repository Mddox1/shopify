#!/bin/bash
# Usage: ./render.sh preview F1 F2 ...   |   ./render.sh film [width]
set -eu
cd "$(dirname "$0")"
W=${W:-1024}; H=$((W*9/16))
clang++ -std=c++20 -O3 -fno-math-errno -ffp-contract=fast main.cpp -o render
mkdir -p out
if [ "$1" = preview ]; then
  shift
  for f in "$@"; do ./render a $W $H $f 1 | ffmpeg -loglevel error -y -f rawvideo -pix_fmt rgb24 -s ${W}x$H -i - out/p-$f.png & done; wait
  exit
fi
N=288; J=$(nproc); C=$(( (N+J-1)/J )); rm -f out/part-*.mp4 out/list.txt
for ((i=0;i<J;i++)); do
  s=$((i*C)); n=$(( s+C>N ? N-s : C )); [ $n -le 0 ] && continue
  (./render a $W $H $s $n | ffmpeg -loglevel error -y -f rawvideo -pix_fmt rgb24 -s ${W}x$H -framerate 24 -i - -c:v libx264 -crf 10 -preset fast -pix_fmt yuv444p out/part-$i.mp4) &
  echo "file part-$i.mp4" >> out/list.txt
done; wait
ffmpeg -loglevel error -y -f concat -i out/list.txt -c copy out/picture.mp4
