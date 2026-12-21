# vibecoded-playground
Where i test small projects coded with AI

## Qwen4 with Basalt-Ada

`./start-qwen4-basalt.sh start` starts the local Qwen4 NVFP4 server;
`./start-qwen4-basalt.sh stop` stops it, and `status` shows its user-service
status. The OpenAI-compatible API is at `http://127.0.0.1:1234/v1`, with
model name `qwen4`. View logs with
`journalctl --user -u vibecoded-qwen4-basalt.service -f`.

The script uses the Basalt installation and model in
`~/.local/share/basalt-ada`, the GPU, the included speculative drafter,
dynamic vision, and NVFP4 KV cache. It configures the model's native
1,048,576-token limit and reserves a 262,144-token KV pool; actual maximum
context also depends on available VRAM. Direct SSD reads for the n-gram table
save system RAM. NVFP4 KV is a lossy memory-saving choice. On the RTX 4090,
a 262,150-token prompt completed successfully and Basalt reported a
1,048,576-token KV ceiling; a full 1M-token prompt has not been tested.
The server uses substantial RAM and VRAM, so other applications can reduce
the available context or cause loading to fail.

`BASALT_DIR`, `BASALT`, `MODEL`, `HOST`, `PORT`, `CTX_SIZE`, and `KV_POOL`
can be overridden in the environment when starting. Restart after changing
settings. The default host is local-only; exposing the server to a network
without authentication is unsafe.

Pi is installed for the current user and defaults to this local model. Start
Basalt first, then run `pi` in the project you want to work on. Pi's provider
and default-model settings are in `~/.pi/agent/models.json` and
`~/.pi/agent/settings.json`.
