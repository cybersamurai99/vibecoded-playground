#!/usr/bin/env bash
set -euo pipefail

MODEL_DIR="${MODEL_DIR:-$HOME/.lmstudio/models/unsloth/Qwen3.8-27B-GGUF}"
MODEL="${MODEL:-$MODEL_DIR/Qwen3.8-27B-UD-Q4_K_S.gguf}"
MMPROJ="${MMPROJ:-$MODEL_DIR/mmproj-F16.gguf}"
LLAMA_SERVER="${LLAMA_SERVER:-$(command -v llama-server || true)}"

CTX_SIZE="${CTX_SIZE:-81920}"
NGL="${NGL:-999}"
HOST="${HOST:-127.0.0.1}"
PORT="${PORT:-9931}"
PARALLEL="${PARALLEL:-1}"
USE_MMPROJ="${USE_MMPROJ:-0}"
MODEL_ALIAS="${MODEL_ALIAS:-qwen3.8}"

if [[ -z "$LLAMA_SERVER" || ! -x "$LLAMA_SERVER" ]]; then
    echo "error: llama-server was not found in PATH" >&2
    exit 1
fi

if [[ ! -f "$MODEL" ]]; then
    echo "error: model file not found: $MODEL" >&2
    exit 1
fi

args=(
    --model "$MODEL"
    --alias "$MODEL_ALIAS"
    --ctx-size "$CTX_SIZE"
    --n-gpu-layers "$NGL"
    --flash-attn on
    --cache-type-k q8_0
    --cache-type-v q8_0
    --batch-size 2048
    --ubatch-size 512
    --parallel "$PARALLEL"
    --host "$HOST"
    --port "$PORT"
    --jinja
    --reasoning on
    --reasoning-effort xhigh
    --spec-type draft-mtp
    --spec-draft-type-k q8_0
    --spec-draft-type-v q8_0
    --temperature 1.0
    --top-p 0.95
    --top-k 20
    --min-p 0.0
    --presence-penalty 0.0
    --repeat-penalty 1.0
)

if [[ "$USE_MMPROJ" == "1" ]]; then
    if [[ ! -f "$MMPROJ" ]]; then
        echo "error: multimodal projector not found: $MMPROJ" >&2
        exit 1
    fi
    args+=(--mmproj "$MMPROJ")
else
    args+=(--no-mmproj)
fi

echo "Starting Qwen3.8-27B on $HOST:$PORT with context size $CTX_SIZE"
exec "$LLAMA_SERVER" "${args[@]}"
