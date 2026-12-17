#!/usr/bin/env bash
# Installs the brand's Arabic fonts (SIL OFL, from github.com/google/fonts) as user fonts, so engines that use
# system fonts (the motion-graphics skill engine, FFmpeg drawtext) render with the same typography as the studio
# engine (which bundles @fontsource). Idempotent. Free; no paid service.
set -euo pipefail
DEST="${FONT_DIR:-$HOME/.local/share/fonts/xtq-brand}"
BASE="https://raw.githubusercontent.com/google/fonts/main/ofl"
mkdir -p "$DEST"
fetch() { [ -s "$DEST/$2" ] || curl -fsSL --retry 3 -o "$DEST/$2" "$BASE/$1"; }
fetch "cairo/Cairo%5Bslnt,wght%5D.ttf"                 "Cairo-Variable.ttf"
fetch "notokufiarabic/NotoKufiArabic%5Bwght%5D.ttf"   "NotoKufiArabic-Variable.ttf"
for w in Regular Medium SemiBold Bold; do fetch "ibmplexsansarabic/IBMPlexSansArabic-$w.ttf" "IBMPlexSansArabic-$w.ttf"; done
fetch "notonaskharabic/NotoNaskhArabic%5Bwght%5D.ttf" "NotoNaskhArabic-Variable.ttf"
fc-cache -f "$DEST" >/dev/null
for f in "Cairo" "Noto Kufi Arabic" "IBM Plex Sans Arabic" "Noto Naskh Arabic"; do
  m=$(fc-match -f '%{family[0]}' "$f"); [ "$m" = "$f" ] && echo "✓ $f" || { echo "✗ $f (matched: $m)"; exit 1; }
done
