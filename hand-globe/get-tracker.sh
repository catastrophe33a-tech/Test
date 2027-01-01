#!/bin/sh
# Brings the hand tracker (MediaPipe tasks-vision 0.10.21), too big for the repository, into page/tracker.
set -e
cd "$(dirname "$0")/page/tracker"
base=https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21
curl -fsSL -o vision_wasm_internal.js $base/wasm/vision_wasm_internal.js
curl -fsSL -o vision_wasm_internal.wasm $base/wasm/vision_wasm_internal.wasm
curl -fsSL -o vision_bundle.js $base/vision_bundle.cjs
curl -fsSL -o hand_landmarker.task https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task
