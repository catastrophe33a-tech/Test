#!/bin/sh
# Brings the hand tracker (MediaPipe tasks-vision 0.10.21), too big for the repository, into page/tracker.
set -e
cd "$(dirname "$0")/page/tracker"
base=https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21
curl -fsSL -o vision_wasm_internal.js $base/wasm/vision_wasm_internal.js
curl -fsSL -o vision_wasm_internal.wasm $base/wasm/vision_wasm_internal.wasm
curl -fsSL -o vision_bundle.js $base/vision_bundle.cjs
curl -fsSL -o hand_landmarker.task https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task
# The second hand reader: WebGPU Vision (MIT, code) with Google's hand model (Apache 2.0), at one fixed version.
base=https://raw.githubusercontent.com/Sonified/webgpu-vision/672367e2e7210cbb8bf3d2e0bf85c5f263e11dd1
curl -fsSL $base/engine/model-runner.js | sed -e "s/^import .*log-gates.js';$/const log = () => {};/" -e 's/^export class ModelRunner/self.ModelRunner = class ModelRunner/' > chip-runner.js
curl -fsSL -o chip-hand.json $base/models/hand/hand_landmark_standard/hand_landmark_standard.json
curl -fsSL -o chip-hand.bin $base/models/hand/hand_landmark_standard/hand_landmark_standard.bin
for f in conv2d maxpool resize gemm global_avg_pool add fused_block transpose_nhwc pad_channels; do printf '\n//////// %s\n' $f; curl -fsSL $base/engine/$f.wgsl; done > chip-shaders.txt
curl -fsSL -o chip-LICENSE.txt $base/LICENSE
