# Verification status

Run `scripts/verify.sh` (`--quick` skips the 1080p renders). Synthetic data, local rendering, **no paid call, no MaxFusion generation**.

## Verified (automated)
- Protection: SHA-256 lock + Git refs for **both** skills, drift detection, both unchanged after a full run; upstream clone left clean.
- Script analysis, route allocation, directives, VO alignment, visual identity, frame-quantised timeline.
- Motion Graphics rendering via the real motion-graphics CLI (1080p, opaque + alpha overlays); EDL; FFmpeg assembly, VO mix, loudness; manifest.
- Approval enforcement: plan/render gates, hash staleness, cost ledger (budget 0, hash-bound items, tamper detection, per-item counting).
- **Real collage contract** (read from upstream `main`@`2e9b8a9`): reviewed/drift/incompatible detection; enable refused unless reviewed.
- **Gate enforcement for the real flow**: preflight refuses image without Gate 1 + approved ledger item; video without Gate 2 / changed still / model decision; speech refused; ingest refuses un-gated clips and wrong models; re-quote invalidates approvals.
- **Real-format footage compatibility**: the upstream repo's own example MP4s (real outputs of the real skill: 720x1280, 24 fps, 5 s, H.264, voiced AAC) are accepted by the delivery check, audio stripped with the skill's own command, conformed to 16:9 / 9:16 / 1:1 without cropping, and assembled with motion-graphics scenes and a `both` alpha overlay at 1080p (labelled `FIXTURE-COLLAGE`).
- MaxFusion connector, read-only: reachable (`maxfusion_get_me`), model list read, prices quoted with `maxfusion_quote_operations` (still 15 credits, 5 s 720p video 30 credits).

## UNVERIFIED
- **Any real generation** through the connector: `maxfusion_generate_image`, `maxfusion_upload_asset`, `maxfusion_generate_video`, `maxfusion_get_job` were never called (credits were not spent). Job polling, asset URLs, upload sessions and real output of `gemini-omni-1.2-flash` are untested.
- The retired model: upstream says `gemini-omni-flash` is locked; the connector says retired. Substitution needs the user's decision; not decided.
- Clips actually generated for **this** documentary (fixtures show format compatibility, not content fit).
- Whether `maxfusion_upload_asset` is free (not quoted).
- Upstream backups: none exist or were found for either skill.
- The collage skill is not installed under `.claude/skills/`; it was read from a local clone of the upstream repo.
