#!/usr/bin/env bash
# Synthesise a small, royalty-free SFX kit locally with FFmpeg (no downloads, no credits).
# Usage: make-sfx.sh <output-dir>
source "$(dirname "$0")/_common.sh"
OUT="${1:?usage: make-sfx.sh <output-dir>}"
mkdir -p "$OUT"
gen() { local name="$1"; shift; ffmpeg -hide_banner -loglevel error -y "$@" -ar 48000 -ac 2 "$OUT/$name.wav"; }
# whoosh: band-passed noise with a swept fade in/out
gen whoosh -f lavfi -i "anoisesrc=d=0.7:c=pink:a=0.9" -af "highpass=f=400,lowpass=f=5000,afade=t=in:d=0.35:curve=exp,afade=t=out:st=0.35:d=0.35:curve=exp,volume=1.4"
# swoosh-down: darker, faster
gen swoosh-down -f lavfi -i "anoisesrc=d=0.45:c=brown:a=1" -af "lowpass=f=1800,afade=t=in:d=0.12,afade=t=out:st=0.12:d=0.33,volume=2.2"
# pop: short sine blip with pitch drop
gen pop -f lavfi -i "sine=f=880:d=0.12" -af "asetrate=48000*1.0,aresample=48000,afade=t=out:st=0.02:d=0.10,volume=0.9"
# click: UI tick
gen click -f lavfi -i "sine=f=2400:d=0.03" -af "afade=t=out:st=0.005:d=0.025,volume=0.7"
# tick: counter/timeline tick
gen tick -f lavfi -i "sine=f=1500:d=0.05" -af "afade=t=out:st=0.01:d=0.04,volume=0.5"
# impact: low boom for title hits
gen impact -f lavfi -i "sine=f=55:d=1.2" -f lavfi -i "anoisesrc=d=0.25:c=brown:a=0.8" -filter_complex "[0]afade=t=out:st=0.05:d=1.1[a];[1]lowpass=f=300,afade=t=out:d=0.25[b];[a][b]amix=inputs=2:normalize=0,volume=1.6"
# riser: rising tone + noise, for builds into section cards
gen riser -f lavfi -i "aevalsrc='0.35*sin(2*PI*(200*t+600*t*t/2))':d=2:s=48000" -f lavfi -i "anoisesrc=d=2:c=white:a=0.25" -filter_complex "[1]highpass=f=2000[n];[0][n]amix=inputs=2:normalize=0,afade=t=in:d=1.8:curve=exp,afade=t=out:st=1.9:d=0.1"
# type: typewriter key
gen type -f lavfi -i "anoisesrc=d=0.04:c=white:a=0.8" -af "highpass=f=3000,afade=t=out:st=0.005:d=0.035,volume=0.8"
# paper: rustle for collage pieces
gen paper -f lavfi -i "anoisesrc=d=0.35:c=pink:a=0.6" -af "highpass=f=1500,lowpass=f=9000,tremolo=f=28:d=0.8,afade=t=in:d=0.05,afade=t=out:st=0.15:d=0.2"
mg_log "SFX kit written to $OUT: $(ls "$OUT" | tr '\n' ' ')"
