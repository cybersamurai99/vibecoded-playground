#!/usr/bin/env bash
set -euo pipefail

MODEL_DIR="${MODEL_DIR:-$HOME/.lmstudio/models/lmstudio-community/Qwen4-35B-A3B-GGUF}"
MODEL="${MODEL:-$MODEL_DIR/Qwen4-35B-A3B-Q4_K_M.gguf}"
LLAMA_CLI="${LLAMA_CLI:-$(command -v llama-cli || true)}"

CTX_SIZE="${CTX_SIZE:-32768}"
NGL="${NGL:-999}"

if [[ -z "$LLAMA_CLI" || ! -x "$LLAMA_CLI" ]]; then
    echo "error: llama-cli was not found in PATH" >&2
    exit 1
fi

if [[ ! -f "$MODEL" ]]; then
    echo "error: model file not found: $MODEL" >&2
    exit 1
fi

exec "$LLAMA_CLI" \
    --model "$MODEL" \
    --ctx-size "$CTX_SIZE" \
    --n-gpu-layers "$NGL" \
    --flash-attn on \
    --jinja \
    --no-mmproj \
    --reasoning on \
    --reasoning-effort high \
    --temperature 1.0 \
    --top-p 0.95 \
    --top-k 20 \
    --min-p 0.0 \
    --presence-penalty 0.0 \
    --repeat-penalty 1.0 \
    "$@"
