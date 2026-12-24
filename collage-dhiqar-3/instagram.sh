#!/bin/sh
# The file for Instagram: sh instagram.sh [OUT] [FRAMES]   (after node build.mjs; about nine minutes on four cores)
# 1440x2560 at 30 pictures a second, H.264 High 4:2:0, a closed group of pictures every two seconds, no B-pictures,
# AAC 48 kHz, no edit list, the index in front and never more than 25 Mbit in a second: what Meta's own specification asks for (see FACTS.md).
set -e
cd "$(dirname "$0")"
OUT=${1:-renders/dhiqar-reel3-instagram.mp4}; F=${2:-renders/frames2k}
node film.mjs "$F" 1.3333333
python3 sound.py renders/sound.wav
# Without an edit list the 1024 samples the sound encoder puts in front stay in the file. The sound therefore starts 1024 samples in, with its own time kept:
# the run-in lands on zero, picture and sound stay together and every picture lasts exactly as long as the next.
D=$(cat duration)
ffmpeg -v error -y -framerate 30 -i "$F/frame_%06d.jpg" -i renders/sound.wav \
  -filter_complex "[0:v]scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv:flags=bicubic+accurate_rnd+full_chroma_int+full_chroma_inp,format=yuv420p[v];[1:a]atrim=start_sample=1024,apad=whole_len=$((D * 48000 - 1024))[a]" \
  -map "[v]" -map "[a]" -c:v libx264 -profile:v high -preset medium -crf 17 -maxrate 17M -bufsize 7M -g 60 -bf 0 -flags +cgop \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv -c:a aac -b:a 192k -ar 48000 -ac 2 -t "$D" -use_editlist 0 -movflags +faststart "$OUT"
ls -la "$OUT"
