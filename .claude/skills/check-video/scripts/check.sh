#!/bin/sh
# Checks a finished video: sh check.sh FILE [EXPECTED_SECONDS]
# Writes FILE.check.txt and FILE.sheet.jpg beside it. Exit 0: no FAIL. 1: at least one FAIL. 2: could not check.
F=${1:-}; WANT=${2:-}
[ -f "$F" ] || { echo "Usage: sh check.sh FILE [EXPECTED_SECONDS] (no video at '$F')"; exit 2; }
for t in ffmpeg ffprobe awk; do command -v $t >/dev/null 2>&1 || { echo "Not checked: $t is not installed."; exit 2; }; done

BASE=${F%.*}; OUT=$BASE.check.txt; SHEET=$BASE.sheet.jpg
TMP=$(mktemp -d) || exit 2
trap 'rm -rf "$TMP"' EXIT
R=$TMP/report; : > "$R"
say() { printf '%s  %s\n' "$1" "$2" >> "$R"; }
v() { ffprobe -v error -select_streams "$1" -show_entries "$2" -of default=nw=1:nk=1 "$F" 2>/dev/null | head -n 1; }
calc() { awk "BEGIN{exit !($1)}"; }

W=$(v v:0 stream=width); H=$(v v:0 stream=height)
D=$(ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$F" 2>/dev/null)
[ -n "$W" ] && [ -n "$D" ] && [ "$D" != N/A ] || { echo "Not checked: '$F' has no readable picture or length."; exit 2; }

# Picture
if [ $((W * 16)) -eq $((H * 9)) ] && [ "$W" -ge 1080 ]; then say PASS "size ${W}x${H}, 9:16"
elif [ $((W * 16)) -eq $((H * 9)) ]; then say WARN "size ${W}x${H}: 9:16 but smaller than 1080x1920"
else say WARN "size ${W}x${H}: not 9:16, right only if that was planned"; fi
FPS=$(v v:0 stream=avg_frame_rate | awk -F/ '{printf "%.2f", ($2 ? $1/$2 : $1)}')
if calc "$FPS >= 23.9"; then say PASS "$FPS pictures a second"; else say WARN "only $FPS pictures a second"; fi
C=$(v v:0 stream=codec_name); P=$(v v:0 stream=pix_fmt)
if [ "$C" = h264 ] && [ "$P" = yuv420p ]; then say PASS "H.264, yuv420p"; else say WARN "$C, $P: phones and Instagram expect h264, yuv420p"; fi

# Length
if [ -n "$WANT" ]; then
  if calc "($D - $WANT)^2 <= 0.25"; then say PASS "length $D s, planned $WANT s"; else say FAIL "length $D s, planned $WANT s"; fi
else say INFO "length $D s"; fi

# Sound
if [ -z "$(v a:0 stream=codec_name)" ]; then say WARN "no sound track, right only if that was planned"
else
  AD=$(v a:0 stream=duration)
  case $AD in ''|N/A) ;; *) if calc "$D - $AD > 0.5"; then say WARN "the sound ends at $AD s, before the picture"; fi ;; esac
  ffmpeg -hide_banner -nostats -i "$F" -map 0:a:0 -af ebur128=peak=true -f null - 2> "$TMP/loud"
  L=$(awk '/Summary/{s=1} s && $1=="I:"{print $2; exit}' "$TMP/loud")
  K=$(awk '/Summary/{s=1} s && $1=="Peak:"{print $2; exit}' "$TMP/loud")
  case $L in
    ''|*inf*|*nan*) say FAIL "the sound track is silent" ;;
    *) if calc "$L < -50"; then say FAIL "the sound track is almost silent ($L LUFS)"
       elif calc "$L < -20 || $L > -10"; then say WARN "loudness $L LUFS, reels usually sit near -14"
       else say PASS "loudness $L LUFS"; fi ;;
  esac
  case $K in ''|*inf*) ;; *) if calc "$K > -0.1"; then say WARN "sound peaks at $K dBFS and may distort"; fi ;; esac
fi

# Black and frozen stretches
ffmpeg -hide_banner -nostats -i "$F" -map 0:v:0 -vf "blackdetect=d=0.4:pix_th=0.06,freezedetect=n=0.001:d=1.5" -f null - 2> "$TMP/look" ||
  say FAIL "the file does not play to its end without errors"
B=$(sed -n 's/.*black_start:\([0-9.]*\) black_end:\([0-9.]*\).*/\1-\2/p' "$TMP/look" | tr '\n' ' ')
Z=$(awk '/freeze_start/{s=$NF} /freeze_end/{printf "%s-%s ", s, $NF; s=""} END{if (s != "") printf "%s-end ", s}' "$TMP/look")
if [ -n "$B" ]; then say WARN "black at $B(seconds)"; else say PASS "no black stretch"; fi
if [ -n "$Z" ]; then say WARN "nothing moves at $Z(seconds)"; else say PASS "no frozen stretch"; fi

# Upload limits
S=$(wc -c < "$F" | tr -d ' ')
M=$(ffprobe -v error -show_entries packet=dts_time,size -of csv=p=0 "$F" 2>/dev/null |
  awk -F, '$1 != "N/A"{b[int($1)] += $2} END{for (i in b) if (b[i] > m) m = b[i]; printf "%.1f", m * 8 / 1e6}')
if [ "$S" -le 300000000 ]; then say PASS "$((S / 1000000)) MB"; else say FAIL "$((S / 1000000)) MB, Instagram takes 300"; fi
if calc "$M <= 25"; then say PASS "busiest second $M Mbit"; else say FAIL "busiest second $M Mbit, Instagram takes 25"; fi
at() { LC_ALL=C grep -abo "$1" "$F" 2>/dev/null | head -n 1 | cut -d: -f1; }
I=$(at moov); A=$(at mdat)
if [ -n "$I" ] && [ -n "$A" ]; then
  if [ "$I" -lt "$A" ]; then say PASS "index in front"; else say WARN "index at the end, add -movflags +faststart"; fi
fi

# Contact sheet: 24 moments, or fewer in a very short film
N=$(awk "BEGIN{n=int($D * 4); print (n > 24 ? 24 : (n < 1 ? 1 : n))}")
if ffmpeg -v error -y -i "$F" -map 0:v:0 -vf "fps=$N/$D,scale=270:-2,tile=6x$(((N + 5) / 6)):padding=6" -frames:v 1 -update 1 "$SHEET" 2>/dev/null && [ -s "$SHEET" ]; then
  say LOOK "open $SHEET, one picture every $(awk "BEGIN{printf \"%.1f\", $D / $N}") s"
else say WARN "no contact sheet was made, take stills by hand"; fi

{ echo "Checked $(basename "$F") on $(date '+%Y-%m-%d %H:%M')"; cat "$R"; } > "$OUT"
cat "$OUT"
grep -q '^FAIL' "$OUT" && exit 1
exit 0
