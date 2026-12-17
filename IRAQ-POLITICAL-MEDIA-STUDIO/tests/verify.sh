#!/usr/bin/env bash
# Full local verification: environment, engine typecheck, unit + integration tests, Remotion render check.
# No network calls to paid services, no credits, nothing written outside temp folders (except .cache/ snapshots).
set -euo pipefail
cd "$(dirname "$0")/.."
echo "== environment"; node -v; ffmpeg -version | head -1
[ -x /opt/pw-browsers/chromium_headless_shell ] || [ -n "${IPMS_BROWSER:-}" ] || echo "note: no local headless shell; Remotion will try to download one"
[ -d node_modules/remotion ] || npm install --no-audit --no-fund
echo "== typecheck engine"; npx tsc --noEmit -p engine/tsconfig.json && echo "typecheck OK"
echo "== tests"; npm test --silent
if [ "${1:-}" != "--quick" ]; then echo "== render check"; node tests/render/render-check.mjs; fi
echo "== all checks passed"
