# Verification status

Run `scripts/verify.sh`. Everything uses synthetic data and local rendering; no paid API, no network.

## Verified (automated)
- Protection: SHA-256 lock + Git refs, drift detection (content and backup files), upstream skills unchanged after a full run.
- Script analysis, route allocation (motion / collage / both), directives, `dataRef`, VO alignment (exact + perturbed), pause-too-short error.
- Visual identity: style → motion theme, off-palette detection; consistent fonts/colours across scenes.
- Timeline: frame-quantised, contiguous, drift < 1 frame vs VO; word-anchored SFX.
- Motion Graphics rendering through the real motion-graphics CLI (1080p, opaque + alpha overlays).
- EDL generation and FFmpeg assembly with VO mix, loudness, 48 kHz AAC; manifest.
- Approval enforcement: plan/render gates, hash staleness, preview required, protection required.
- Cost ledger: pending/approved/declined, budget cap, hash-bound items, tamper detection, gate exit codes.
- Adapter plumbing: disabled by default; refuses enable/generate; MOCK adapter end-to-end; bindings runner and paid-operation gating using a **test double** (a fake skill folder created by the test).

## UNVERIFIED (needs the real collage-broll-explainers skill)
- Its actual location, branch and repository (not found in this repo, any branch, or user skill folders).
- Its commands, arguments, output formats and folder layout (no bindings exist).
- Whether it can generate vs only collect, what it costs, what clip sizes/fps/audio it produces.
- Real collage clips in the EDL, assembly with real B-roll, and `both` overlays over real collage footage.
- Whether it expects different style/brief fields than the neutral brief.
- Its backups (none were found; nothing to preserve or verify).
