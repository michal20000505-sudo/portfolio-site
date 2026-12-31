#!/bin/bash
# bash render.sh draft|final   → film w dwóch wersjach końcówki: reel_urodziny_*.mp4 i reel_nowyrok_*.mp4
# Części powstają w osobnych procesach naraz; wersje różnią się tylko ostatnią częścią (od 36,7 s: lecą zdjęcia do mozaiki).
MODE=${1:-draft}; if [ $MODE = draft ]; then export SCALE=540; F=30; N=1; else F=60; N=6; fi
part() { END=$1 FROM=$3 TO=$4 node record.js video $F $N part_${MODE}_$2.mp4 > part_$2.log 2>&1; }
part urodziny 0 0 12.5 & part urodziny 1 12.5 18.75 & part urodziny 2 18.75 25 & part urodziny 3 25 36.7 & ( part urodziny u 36.7 42; part nowyrok n 36.7 42 ) & wait
for v in "urodziny u" "nowyrok n"; do set -- $v; printf "file 'part_${MODE}_%s.mp4'\n" 0 1 2 3 $2 > list_$1.txt
  ffmpeg -y -v error -f concat -safe 0 -i list_$1.txt -i music.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -ar 48000 -movflags +faststart -shortest reel_$1_$MODE.mp4; ls -la reel_$1_$MODE.mp4; done
