# Shared helpers for motion-graphics scripts. Source, don't run.
set -euo pipefail
MG_SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MG_ENGINE="$MG_SKILL_DIR/engine"
# Shared projects root (also used by collage-broll-explainers). Override with MG_PROJECTS_DIR.
_mg_root() { git -C "${PWD}" rev-parse --show-toplevel 2>/dev/null || pwd; }
MG_PROJECTS_DIR="${MG_PROJECTS_DIR:-$(_mg_root)/video-projects}"
mg_log() { printf '\033[1;36m[motion-graphics]\033[0m %s\n' "$*" >&2; }
mg_die() { printf '\033[1;31m[motion-graphics] ERROR:\033[0m %s\n' "$*" >&2; exit 1; }
mg_project_path() {
  local p="$1"
  if [[ -d "$p" ]]; then (cd "$p" && pwd); elif [[ -d "$MG_PROJECTS_DIR/$p" ]]; then echo "$MG_PROJECTS_DIR/$p"; else mg_die "project not found: $p"; fi
}
mg_require_engine() {
  [[ -d "$MG_ENGINE/node_modules/remotion" ]] || mg_die "engine not installed. Run: bash $MG_SKILL_DIR/scripts/setup.sh"
}
mg_hash() { sha256sum "$1" | cut -c1-16; }
