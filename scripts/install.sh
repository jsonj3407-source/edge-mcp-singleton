#!/usr/bin/env bash
# Unix skeleton installer for edge-mcp-singleton (sidecar default).
# Usage:
#   bash scripts/install.sh
#   bash scripts/install.sh --browser chrome
#   bash scripts/install.sh --skip-configure
#   bash scripts/install.sh --also-patch

set -euo pipefail
REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO_ROOT"

BROWSER="chrome"
SKIP_CONFIGURE=0
SKIP_PATCH=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --browser) BROWSER="$2"; shift 2 ;;
    --skip-configure) SKIP_CONFIGURE=1; shift ;;
    --skip-patch) SKIP_PATCH=1; shift ;;
    --also-patch) SKIP_PATCH=0; shift ;; # backward compat: patch is default
    *) echo "Unknown arg: $1"; exit 1 ;;
  esac
done

echo "=== edge-mcp-singleton one-click install (Unix) ==="
echo "Repo: $REPO_ROOT"
echo "Upstream: https://github.com/hangwin/mcp-chrome"
echo

NODE_BIN="${EDGE_MCP_NODE:-$(command -v node || true)}"
if [[ -z "$NODE_BIN" ]]; then
  echo "Node.js not found"; exit 1
fi
MAJOR="$("$NODE_BIN" -p "process.versions.node.split('.')[0]")"
if [[ "$MAJOR" -lt 20 ]]; then
  echo "Node.js >= 20 required (found $("$NODE_BIN" -v))"; exit 1
fi
echo "[ok] Node: $("$NODE_BIN" -v) @ $NODE_BIN"

echo "[..] npm install -g mcp-chrome-bridge"
npm install -g mcp-chrome-bridge

echo "[..] mcp-chrome-bridge register --browser $BROWSER"
mcp-chrome-bridge register --browser "$BROWSER" || echo "[warn] register failed — check upstream docs"

echo "[..] npm install (this repo)"
npm install

if [[ "$SKIP_CONFIGURE" -eq 0 ]]; then
  echo "[..] configure Cursor + Codex"
  "$NODE_BIN" ./scripts/configure.mjs
else
  echo "[skip] configure"
fi

if [[ "$SKIP_PATCH" -eq 0 ]]; then
  echo "[..] patch live Native Host bridge (required)"
  "$NODE_BIN" ./scripts/patch-bridge.mjs || echo "[warn] patch failed"
else
  echo "[skip] patch (not recommended)"
fi

echo "[..] doctor"
"$NODE_BIN" ./scripts/doctor.mjs || true

cat <<'EOF'

=== MANUAL STEP (required) ===
1. Install the Chrome MCP browser extension from upstream:
   https://github.com/hangwin/mcp-chrome
2. Connect the extension so http://127.0.0.1:12306/mcp is up
3. Restart Cursor / Codex
4. Verify: npm run probe
If Already connected later: npm run recover
Done.
EOF
