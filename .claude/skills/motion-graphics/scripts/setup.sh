#!/usr/bin/env bash
# Install the Remotion engine's dependencies (idempotent, local only, no paid services).
source "$(dirname "$0")/_common.sh"
cd "$MG_ENGINE"
if [[ -d node_modules/remotion && node_modules/.package-lock.json -nt package.json ]]; then
  mg_log "engine already installed"
else
  mg_log "installing engine dependencies (npm)…"
  if [[ -f package-lock.json ]]; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund; fi
fi
mg_log "typechecking engine…"
npx tsc --noEmit
mg_log "engine ready: $MG_ENGINE"
