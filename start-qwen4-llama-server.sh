#!/usr/bin/env bash
set -euo pipefail

HF_MODEL="${HF_MODEL:-unsloth/Qwen4-35B-A3B-GGUF:UD-Q4_K_M}"
MMPROJ="${MMPROJ:-$HOME/.lmstudio/models/lmstudio-community/Qwen4-35B-A3B-GGUF/mmproj-Qwen4-35B-A3B-BF16.gguf}"
LLAMA_SERVER="${LLAMA_SERVER:-$(command -v llama-server || true)}"

CTX_SIZE="${CTX_SIZE:-32768}"
NGL="${NGL:-999}"
HOST="${HOST:-127.0.0.1}"
PORT="${PORT:-1234}"
PARALLEL="${PARALLEL:-1}"
USE_MMPROJ="${USE_MMPROJ:-0}"
MODEL_ALIAS="${MODEL_ALIAS:-qwen4}"

if [[ -z "$LLAMA_SERVER" || ! -x "$LLAMA_SERVER" ]]; then
    echo "error: llama-server was not found in PATH" >&2
    exit 1
fi

args=(
    -hf "$HF_MODEL"
    --alias "$MODEL_ALIAS"
    --ctx-size "$CTX_SIZE"
    --n-gpu-layers "$NGL"
    --flash-attn on
    --batch-size 2048
    --ubatch-size 512
    --parallel "$PARALLEL"
    --host "$HOST"
    --port "$PORT"
    --jinja
    --reasoning on
    --reasoning-effort high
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

echo "Starting $HF_MODEL on $HOST:$PORT with context size $CTX_SIZE"
exec "$LLAMA_SERVER" "${args[@]}"
