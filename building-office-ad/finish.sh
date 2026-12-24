#!/bin/sh
# joins picture and sound at web loudness (-14 LUFS) -> building-office-ad.mp4
set -e; cd "$(dirname "$0")"
L=$(ffmpeg -hide_banner -i work/mix.wav -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | awk '/input_i"/{gsub(/[",]/,"");print $3}')
G=$(awk "BEGIN{print -14-($L)}")
ffmpeg -y -v error -i work/picture.mp4 -i work/mix.wav -af "volume=${G}dB,alimiter=limit=0.8:level=disabled,aresample=48000" -c:v libx264 -preset slow -crf 20 -maxrate 6M -bufsize 12M -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 256k -movflags +faststart -shortest building-office-ad.mp4
