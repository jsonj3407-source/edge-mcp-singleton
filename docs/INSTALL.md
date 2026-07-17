# Installation guide

Companion installer for **[hangwin/mcp-chrome](https://github.com/hangwin/mcp-chrome)** / **`mcp-chrome-bridge`** plus this repo’s multi-session sidecar.

> This project is **not** an official fork of mcp-chrome. Extension binaries are **not** auto-installed.

## Prerequisites

- Node.js **≥ 20**
- Microsoft Edge (Windows primary) or Chrome/Chromium
- Cursor and/or Codex (or any stdio MCP client)

## Path A — One-click sidecar (recommended)

### Windows

```powershell
git clone https://github.com/jsonj3407-source/edge-mcp-singleton.git
cd edge-mcp-singleton
powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1
```

Options:

```powershell
.\scripts\install.ps1 -Browser chrome
.\scripts\install.ps1 -SkipConfigure
.\scripts\install.ps1 -AlsoPatch
```

Or: `npm run setup:win`

### macOS / Linux

```bash
git clone https://github.com/jsonj3407-source/edge-mcp-singleton.git
cd edge-mcp-singleton
bash scripts/install.sh
# bash scripts/install.sh --browser chrome --also-patch
```

Or: `npm run setup:unix`

### What the installer does

1. Installs `mcp-chrome-bridge` globally  
2. Registers Native Host (`edge` on Windows by default)  
3. `npm install` in this repo  
4. Writes Cursor `~/.cursor/mcp.json` and Codex `~/.codex/config.toml` (`edge-mcp` → `launcher.mjs`)  
5. Runs `doctor`

### Manual step (always)

1. Install the **Chrome MCP browser extension** from upstream: https://github.com/hangwin/mcp-chrome  
2. Open the browser and **Connect** so `http://127.0.0.1:12306/mcp` is up  
3. Fully restart Cursor / Codex  
4. `npm run probe` → expect `PROBE_OK`

## Path B — Optional bridge patch

See [PATCH.md](./PATCH.md). Sidecar stays the default MCP entry even after patching.

```bash
npm run patch:bridge
npm run unpatch:bridge
```

## Configure only

```bash
npm run configure
npm run configure -- --cursor-only
npm run configure -- --codex-only
npm run configure -- --dry-run
```

## Doctor

```bash
npm run doctor
```

Override bridge path (advanced): `EDGE_MCP_BRIDGE_ROOT=/path/to/mcp-chrome-bridge npm run doctor`

## Related upstream

- Repo: https://github.com/hangwin/mcp-chrome  
- npm: https://www.npmjs.com/package/mcp-chrome-bridge  
- Multi-session issues: [#321](https://github.com/hangwin/mcp-chrome/issues/321), [#345](https://github.com/hangwin/mcp-chrome/issues/345)  
- Pending PRs: [#301](https://github.com/hangwin/mcp-chrome/pull/301), [#346](https://github.com/hangwin/mcp-chrome/pull/346)
