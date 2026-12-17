#!/usr/bin/env bash
# Inspect the environment before choosing a pipeline. Prints a capability report.
source "$(dirname "$0")/_common.sh"
ok() { printf '  \033[32m✔\033[0m %-26s %s\n' "$1" "$2"; }
no() { printf '  \033[33m✘\033[0m %-26s %s\n' "$1" "$2"; }
echo "motion-graphics environment report"
echo "── runtime"
if command -v node >/dev/null; then ok node "$(node -v)"; else no node "missing (Remotion needs Node >= 18)"; fi
if command -v npm >/dev/null; then ok npm "$(npm -v)"; else no npm missing; fi
if command -v ffmpeg >/dev/null; then ok ffmpeg "$(ffmpeg -version | head -1 | cut -d' ' -f3)"; else no ffmpeg "missing (needed for SFX, assembly, contact sheets)"; fi
if command -v ffprobe >/dev/null; then ok ffprobe present; else no ffprobe missing; fi
echo "── encoders"
if command -v ffmpeg >/dev/null; then
  enc=$(ffmpeg -hide_banner -encoders 2>/dev/null)
  for e in libx264 libx265 prores_ks libvpx-vp9 aac libopus; do
    if grep -q " $e " <<<"$enc"; then ok "$e" yes; else no "$e" no; fi
  done
fi
echo "── browser (Remotion renders in headless Chromium)"
B=""
for c in "${MG_BROWSER:-}" /opt/pw-browsers/chromium_headless_shell /opt/pw-browsers/chromium; do
  [[ -n "$c" && -x "$c" ]] && { B="$c"; break; }
done
if [[ -n "$B" ]]; then ok browser "$B"; else no browser "none pre-installed; Remotion will try to download chrome-headless-shell"; fi
echo "── machine"
CPUS=$(nproc 2>/dev/null || echo 1); MEM=$(awk '/MemAvailable/{printf "%.1f", $2/1048576}' /proc/meminfo 2>/dev/null || echo "?")
DISK=$(df -h . | awk 'NR==2{print $4}')
ok cpus "$CPUS (render concurrency)"; ok "memory available" "${MEM} GB"; ok "disk free" "$DISK"
if awk "BEGIN{exit !($MEM >= 3)}" 2>/dev/null; then ok "1080p rendering" "supported"; else no "1080p rendering" "low memory: preview at --scale=0.5, render with --concurrency=1"; fi
echo "── fonts"
FONTS=$(fc-list : family 2>/dev/null || true)
for f in "Inter" "Inter Display" "JetBrains Mono" "Caladea" "Liberation Serif" "DejaVu Sans"; do
  if grep -qF "$f" <<<"$FONTS"; then ok "$f" installed; else no "$f" "missing (fallback used)"; fi
done
AR=$(fc-list :lang=ar family 2>/dev/null | sort -u | tr '\n' ';' || true)
if [[ -n "$AR" ]]; then ok "Arabic/RTL glyphs" "$AR"; else no "Arabic/RTL glyphs" none; fi
echo "── skill"
if [[ -d "$MG_ENGINE/node_modules/remotion" ]]; then ok engine "installed (remotion $(node -p "require('$MG_ENGINE/node_modules/remotion/package.json').version"))"; else no engine "not installed → bash scripts/setup.sh"; fi
ok "projects dir" "$MG_PROJECTS_DIR"
ROOT=$(_mg_root)
COLLAGE=""
for d in "$ROOT/.claude/skills/collage-broll-explainers" "$HOME/.claude/skills/collage-broll-explainers"; do [[ -f "$d/SKILL.md" ]] && COLLAGE="$d"; done
if [[ -n "$COLLAGE" ]]; then ok collage-broll-explainers "$COLLAGE (read its SKILL.md for its folder layout; never modify it)"; else no collage-broll-explainers "not installed here (shared folder layout still works)"; fi
