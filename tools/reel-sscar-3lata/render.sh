#!/bin/bash
# bash render.sh draft|final [części]  → reel_draft.mp4 (540 px, 30 kl./s) albo reel_final.mp4 (1080 px, 60 kl./s, 6 subklatek).
# Części (domyślnie "0 1 2 3 4 5") powstają w osobnych procesach naraz; film składa się, gdy są wszystkie. Sam montaż: bash render.sh final ""
MODE=${1:-draft}; PARTS=${2-0 1 2 3 4 5}; if [ $MODE = draft ]; then export SCALE=540; F=30; N=2; else F=60; N=6; fi
C=(0 6 14 22 30 42 50); for i in $PARTS; do rm -f part_${MODE}_$i.mp4; FROM=${C[$i]} TO=${C[$((i+1))]} node record.js video $F $N part_${MODE}_$i.mp4 > part_$i.log 2>&1 & done; wait
for i in 0 1 2 3 4 5; do [ -s part_${MODE}_$i.mp4 ] || { echo "brak części $i, montaż pominięty"; exit 0; }; echo "file 'part_${MODE}_$i.mp4'"; done > list.txt
ffmpeg -y -v error -f concat -safe 0 -i list.txt -i music.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -ar 48000 -movflags +faststart -shortest reel_$MODE.mp4; ls -la reel_$MODE.mp4
