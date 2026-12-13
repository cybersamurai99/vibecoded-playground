#!/usr/bin/env bash
set -euo pipefail

# Configuration (override via environment variables if desired)
LLAMA_DIR="${LLAMA_DIR:-$HOME/llama.cpp}"
INSTALL_PREFIX="${INSTALL_PREFIX:-/usr/local}"
CUDA_ARCH="${CUDA_ARCH:-}" # Optional; defaults to llama.cpp/CMake native GPU detection.

log() {
  printf '\n[%s] %s\n' "$(date +'%H:%M:%S')" "$*"
}

if [[ ! -r /etc/fedora-release ]]; then
  echo "Error: this installer supports Fedora only." >&2
  exit 1
fi

if [[ "$(uname -m)" != "x86_64" ]]; then
  echo "Error: the configured NVIDIA CUDA repository supports x86_64 only." >&2
  exit 1
fi

require_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Error: required command '$1' not found." >&2
    exit 1
  fi
}

log "Checking NVIDIA driver availability..."
require_cmd nvidia-smi
nvidia-smi --query-gpu=name,driver_version,memory.total --format=csv,noheader

log "Checking NVIDIA CUDA toolkit availability for Fedora..."
FEDORA_VER="$(rpm -E %fedora)"
CUDA_REPO_URL="https://developer.download.nvidia.com/compute/cuda/repos/fedora44/x86_64/cuda-fedora44.repo"
CUDA_REPO_FILE="/etc/yum.repos.d/cuda-fedora44.repo"
CUDA_REPO_ID="cuda-fedora44-x86_64"
CUDA_REPO_ADDED=0

if ! rpm -q cuda-toolkit >/dev/null 2>&1; then
  if [[ ! -f "$CUDA_REPO_FILE" ]]; then
    sudo dnf config-manager addrepo --from-repofile="$CUDA_REPO_URL"
    CUDA_REPO_ADDED=1
  fi

  if ! CUDA_REPO_PACKAGES="$(dnf repoquery --refresh --repo="$CUDA_REPO_ID" --available --qf '%{name}' cuda-toolkit)"; then
    if (( CUDA_REPO_ADDED )); then
      sudo rm -- "$CUDA_REPO_FILE"
    fi
    echo "Error: unable to query NVIDIA's Fedora ${FEDORA_VER} CUDA repository." >&2
    exit 1
  fi

  if ! grep -Fxq 'cuda-toolkit' <<<"$CUDA_REPO_PACKAGES"; then
    if (( CUDA_REPO_ADDED )); then
      sudo rm -- "$CUDA_REPO_FILE"
    fi
    echo "Error: NVIDIA's Fedora ${FEDORA_VER} repository does not provide cuda-toolkit. Check NVIDIA's supported Linux distributions before continuing." >&2
    exit 1
  fi
fi

log "Installing Fedora build dependencies and OpenSSL headers (idempotent)..."
sudo dnf install -y \
  @c-development \
  @development-tools \
  cmake \
  git \
  openssl-devel

if ! rpm -q cuda-toolkit >/dev/null 2>&1; then
  # Install cuda-toolkit rather than full 'cuda' metapackage to avoid driver conflicts.
  sudo dnf install -y cuda-toolkit
fi

# Ensure CUDA binaries and libraries are configured idempotently
if [[ -d /usr/local/cuda/bin ]]; then
  export PATH="/usr/local/cuda/bin:$PATH"

  CUDA_PROFILE_SNIPPET='/etc/profile.d/cuda-llama.sh'
  sudo tee "$CUDA_PROFILE_SNIPPET" >/dev/null <<'EOF'
export PATH="/usr/local/cuda/bin:${PATH}"
export LD_LIBRARY_PATH="/usr/local/cuda/lib64${LD_LIBRARY_PATH:+:${LD_LIBRARY_PATH}}"
EOF
  sudo chmod 0644 "$CUDA_PROFILE_SNIPPET"
fi

require_cmd nvcc
nvcc --version | tail -n 2

log "Cloning or updating llama.cpp in ${LLAMA_DIR}..."
if [[ ! -d "${LLAMA_DIR}/.git" ]]; then
  git clone https://github.com/ggml-org/llama.cpp "$LLAMA_DIR"
else
  git -C "$LLAMA_DIR" fetch --tags --prune origin
  git -C "$LLAMA_DIR" pull --ff-only origin master || git -C "$LLAMA_DIR" pull --ff-only
fi

log "Configuring CMake with CUDA and OpenSSL support..."
CMAKE_ARGS=(
  -B "${LLAMA_DIR}/build"
  -S "$LLAMA_DIR"
  -DGGML_CUDA=ON
  -DLLAMA_OPENSSL=ON
  -DCMAKE_INSTALL_PREFIX="$INSTALL_PREFIX"
  -DCMAKE_INSTALL_LIBDIR=lib64
  '-DCMAKE_INSTALL_RPATH=$ORIGIN/../lib64'
)

if [[ -n "$CUDA_ARCH" ]]; then
  CMAKE_ARGS+=(-DCMAKE_CUDA_ARCHITECTURES="$CUDA_ARCH")
fi

if [[ -x /usr/local/cuda/bin/nvcc ]]; then
  CMAKE_ARGS+=(-DCMAKE_CUDA_COMPILER=/usr/local/cuda/bin/nvcc)
fi

cmake "${CMAKE_ARGS[@]}"

log "Building llama.cpp binaries..."
cmake --build "${LLAMA_DIR}/build" --config Release -j"$(nproc)"

log "Installing binaries to ${INSTALL_PREFIX}/bin..."
sudo cmake --install "${LLAMA_DIR}/build" --config Release
sudo ldconfig

log "Verifying CUDA device detection..."
"${INSTALL_PREFIX}/bin/llama-cli" --list-devices

log "Installation complete. llama.cpp can auto-download GGUF models from Hugging Face with its -hf option when you run a tool later."
log "This installer does not download or run models."