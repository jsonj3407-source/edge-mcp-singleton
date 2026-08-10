#!/usr/bin/env bash
# Unix skeleton installer for edge-mcp-singleton (sidecar default).
# Usage:
#   bash scripts/install.sh
#   bash scripts/install.sh --browser chrome
#   bash scripts/install.sh --extension-id <extension-id>
#   bash scripts/install.sh --skip-configure

set -euo pipefail
REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO_ROOT"

BROWSER="chrome"
SKIP_CONFIGURE=0
EXTENSION_ID="${EDGE_MCP_EXTENSION_ID:-}"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --browser) BROWSER="$2"; shift 2 ;;
    --extension-id) EXTENSION_ID="$2"; shift 2 ;;
    --skip-configure) SKIP_CONFIGURE=1; shift ;;
    *) echo "Unknown arg: $1"; exit 1 ;;
  esac
done

echo "=== edge-mcp-singleton one-click install (Unix) ==="
echo "Repo: $REPO_ROOT"
echo "Owned package: edge-mcp-bridge@1.0.29"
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

echo "[..] npm install -g edge-mcp-bridge@1.0.29"
npm install -g edge-mcp-bridge@1.0.29

if [[ -n "$EXTENSION_ID" ]]; then
  echo "[..] edge-mcp-bridge register --browser $BROWSER --extension-id $EXTENSION_ID"
  edge-mcp-bridge register --browser "$BROWSER" --extension-id "$EXTENSION_ID"
else
  echo "[warn] Extension ID missing. Install the bundled extension, then run:"
  echo "       edge-mcp-bridge register --browser $BROWSER --extension-id <extension-id>"
fi

echo "[..] npm install (this repo)"
npm install

if [[ "$SKIP_CONFIGURE" -eq 0 ]]; then
  echo "[..] configure Cursor + Codex"
  "$NODE_BIN" ./scripts/configure.mjs
else
  echo "[skip] configure"
fi

echo "[..] verify built-in multi-session bridge support"
"$NODE_BIN" ./scripts/verify-bridge.mjs

echo "[..] doctor"
"$NODE_BIN" ./scripts/doctor.mjs || true

cat <<'EOF'

=== MANUAL STEP (required) ===
1. Install releases/chrome-extension/latest/edge-mcp-bridge-latest.zip
2. Register its Extension ID if it was not provided to this script
3. Connect the extension so http://127.0.0.1:12306/mcp is up
4. Restart Cursor / Codex
5. Verify: npm run probe
If Already connected later: npm run recover
Done.
EOF
