#!/usr/bin/env bash
set -euo pipefail

BASALT_DIR="${BASALT_DIR:-$HOME/.local/share/basalt-ada}"
BASALT="${BASALT:-$BASALT_DIR/bin/basalt}"
MODEL="${MODEL:-$BASALT_DIR/models/Qwen4-35B-A3B-NVFP4.basalt}"
HOST="${HOST:-127.0.0.1}"
PORT="${PORT:-1234}"
CTX_SIZE="${CTX_SIZE:-1048576}"
KV_POOL="${KV_POOL:-262144}"
UNIT="vibecoded-qwen4-basalt.service"

if (( $# > 1 )); then
    echo "Usage: $0 {start|stop|status}" >&2
    exit 2
fi

case "${1:-start}" in
    start)
        if systemctl --user is-active --quiet "$UNIT"; then
            echo "Basalt is already running; checking readiness."
        else
            if [[ ! -x "$BASALT" || ! -f "$MODEL" ]]; then
                echo "Error: Basalt executable or model not found: $BASALT, $MODEL" >&2
                exit 1
            fi
            python3 -c 'import socket,sys; s=socket.create_server((sys.argv[1], int(sys.argv[2]))); s.close()' "$HOST" "$PORT"
            systemd-run --user --quiet --collect --unit="$UNIT" \
                --working-directory="$BASALT_DIR" \
                --property=TimeoutStopSec=90 \
                "$BASALT" serve "$MODEL" --alias qwen4 \
                --host "$HOST" --port "$PORT" \
                --max-context "$CTX_SIZE" --kv nvfp4 --kv-pool "$KV_POOL" \
                --ple-io direct --vision dynamic
        fi

        echo "Starting Basalt; logs: journalctl --user -u $UNIT -f"
        for ((i = 0; i < 600; i++)); do
            if ! systemctl --user is-active --quiet "$UNIT"; then
                echo "Error: Basalt stopped during startup. Check its journal:" >&2
                journalctl --user -u "$UNIT" -n 40 --no-pager >&2
                exit 1
            fi
            if curl -fsS --max-time 2 "http://$HOST:$PORT/health" 2>/dev/null |
                python3 -c 'import json,sys; sys.exit(0 if json.load(sys.stdin).get("loaded") is True else 1)' 2>/dev/null; then
                echo "Basalt is ready at http://$HOST:$PORT (model: qwen4)."
                exit 0
            fi
            sleep 2
        done
        echo "Error: Basalt did not become ready within 20 minutes; check its journal." >&2
        exit 1
        ;;
    stop)
        if systemctl --user is-active --quiet "$UNIT"; then
            systemctl --user stop "$UNIT"
            echo "Basalt stopped."
        else
            echo "Basalt is not running."
        fi
        ;;
    status)
        systemctl --user status "$UNIT" --no-pager
        ;;
    *)
        echo "Usage: $0 {start|stop|status}" >&2
        exit 2
        ;;
esac
