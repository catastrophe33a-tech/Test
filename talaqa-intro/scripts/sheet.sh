#!/bin/sh
# sheet.sh out.jpg cols img...
o=$1; c=$2; shift 2; d=$(mktemp -d); i=0
for f in "$@"; do ffmpeg -y -v error -i "$f" -vf scale=480:-2 "$d/$(printf %03d $i).png"; i=$((i+1)); done
ffmpeg -y -v error -i "$d/%03d.png" -vf "tile=${c}x$(( (i+c-1)/c ))" -frames:v 1 -q:v 3 "$o"; rm -r "$d"
