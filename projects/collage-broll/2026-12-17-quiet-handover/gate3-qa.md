# Gate 3 QA: video

## 01-quiet-handover. Verdict: PASS
- Video job db4d5515-9830-48e5-b3e5-079521154020 · video id c28beef6-53b7-4a6e-94a9-2e63bbb71b84
- gemini-omni-1.2-flash, frames mode (start = empty field 5b043e83-…, end = confirmed still cf0ed256-…), 30 credits
- Output: 720x1280 (9:16), 5.00 s; delivered final-5s-noaudio.mp4 has 0 audio streams (the original had an audio track, now stripped)
- First frame: empty purple field (average color #312045, close to #3B1F5C)
- Assembly: table slab → receiving palm → giving hand with key → key settles in palm → finger-to-lips fragment drops in last. Step by step, no fade, cut or zoom.
- No lettering, logos or UI seen in the sampled frames.
- End frame matches the confirmed still (end-frame-comparison.jpg).
- MaxFusion deletes the asset on 2026-12-24 (demo workspace); local copies are in omni/run-v01/.
