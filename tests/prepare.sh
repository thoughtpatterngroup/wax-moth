#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
D=.test-assets
mkdir -p "$D"/{vendor,models,samples}
BASE=https://raw.githubusercontent.com/birdnet-team/birdnet-live-app/c61c2ba5036d73f102cca9b54557184aee7dedab
curl -fL "https://media.githubusercontent.com/media/birdnet-team/birdnet-live-app/c61c2ba5036d73f102cca9b54557184aee7dedab/assets/models/BirdNET%2B_V3.0_Global_10K_FP16_BNL.onnx" -o "$D/models/birdnet.onnx"
curl -fL "$BASE/assets/models/BirdNET%2B_V3.0_Global_10K_FP16_BNL_Labels.csv" -o "$D/models/labels.csv"
curl -fL "https://upload.wikimedia.org/wikipedia/commons/0/01/House_Sparrow.ogg" -o "$D/samples/house-sparrow.ogg"
curl -fL "https://upload.wikimedia.org/wikipedia/commons/c/c5/Banded_Bull_Frog_Call.ogg" -o "$D/samples/banded-bullfrog.ogg"
for f in ort.wasm.min.mjs ort-wasm-simd-threaded.mjs ort-wasm-simd-threaded.wasm;do curl -fL "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.30.0/dist/$f" -o "$D/vendor/$f";done
node tests/inference.mjs
