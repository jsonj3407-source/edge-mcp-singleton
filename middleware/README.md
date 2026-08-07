# edge-mcp-singleton

[English](./README.md) | [简体中文](./README.zh-CN.md) | [日本語](./README.ja.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Node ≥ 20](https://img.shields.io/badge/node-%3E%3D20-brightgreen)](https://nodejs.org)
[![Upstream issue #321](https://img.shields.io/badge/upstream-issue%20%23321-blue)](https://github.com/hangwin/mcp-chrome/issues/321)
[![Upstream issue #345](https://img.shields.io/badge/upstream-issue%20%23345-blue)](https://github.com/hangwin/mcp-chrome/issues/345)

**Second Cursor window killed your Chrome/Edge MCP?**  
Upstream Native Host still allows only one MCP transport (`Already connected to a transport`). This repo is a **complete companion install**: multi-session **sidecar** (default) + optional **bridge patch** — usable **today**, without waiting for upstream merge.

> **Not a fork** of [hangwin/mcp-chrome](https://github.com/hangwin/mcp-chrome). We depend on their MIT `mcp-chrome-bridge` + extension. Star them for the browser tools; star this if multi-window MCP finally works for you.

## Why this exists

| Approach                                                                                                                    | Status                             | Multi Cursor / Codex sessions                                                         |
| --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------- |
| Upstream PR [#301](https://github.com/hangwin/mcp-chrome/pull/301) / [#346](https://github.com/hangwin/mcp-chrome/pull/346) | Still open                         | Per-session server in Native Host                                                     |
| **This repo (sidecar)**                                                                                                     | **Works now**                      | One HTTP link to `:12306`, IPC queue for many stdio clients                           |
| **This repo (bridge patch)**                                                                                                | **Required** until upstream merges | Factory patch on the **Edge-registered** `mcp-chrome-bridge` (not only `npm root -g`) |

## Architecture

```
Cursor / Codex  ──stdio──►  launcher.mjs (sidecar)
                               │ IPC :12308
                               ▼
                          gateway.mjs  ──HTTP──►  mcp-chrome-bridge :12306
                                                    │  [optional patch]
                                                    ▼
                                              Edge / Chrome extension
```

## Quick Start (one-click sidecar)

### Windows + Edge (recommended)

```powershell
git clone https://github.com/jsonj3407-source/edge-mcp-singleton.git
cd edge-mcp-singleton
powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1
```

Install **patches the Edge-registered bridge by default** (required). Skip only with `-SkipPatch` (not recommended).

Afternoon `Already connected` after Cursor reconnects? See [docs/POSTMORTEM-2026-07-17.md](./docs/POSTMORTEM-2026-07-17.md) and run `npm run recover`.

### Then (manual)

1. Install the **upstream browser extension**: https://github.com/hangwin/mcp-chrome
2. Connect it so `http://127.0.0.1:12306/mcp` is live
3. Restart Cursor / Codex
4. `npm run probe` → **`PROBE_OK`**

Full steps: [docs/INSTALL.md](./docs/INSTALL.md) · Patch details: [docs/PATCH.md](./docs/PATCH.md)

## Cursor / Codex

Installer runs `npm run configure` and writes:

- Cursor: `~/.cursor/mcp.json` → `edge-mcp` → `launcher.mjs`
- Codex: `~/.codex/config.toml` → `[mcp_servers.edge-mcp]`

Templates: `templates/`

## Scripts

| Command                            | Purpose                                                            |
| ---------------------------------- | ------------------------------------------------------------------ |
| `npm run setup:win` / `setup:unix` | One-click install                                                  |
| `npm run configure`                | Merge MCP config only                                              |
| `npm run doctor`                   | Check Node / bridge / ports / patch flag                           |
| `npm run patch:bridge`             | Patch the **Edge-registered** bridge (required until upstream fix) |
| `npm run unpatch:bridge`           | Restore bridge from backup                                         |
| `npm run recover`                  | Clear stale Host session + restart gateway                         |
| `npm run probe`                    | Sidecar health → `PROBE_OK`                                        |

## Environment

| Variable                | Default                      | Meaning                            |
| ----------------------- | ---------------------------- | ---------------------------------- |
| `EDGE_MCP_HTTP_URL`     | `http://127.0.0.1:12306/mcp` | Native Host MCP URL                |
| `EDGE_MCP_GATEWAY_PORT` | `12308`                      | Sidecar IPC port                   |
| `EDGE_MCP_NODE`         | (auto)                       | Force Node ≥ 20 path in installers |

## Compliance

- Upstream: [hangwin/mcp-chrome](https://github.com/hangwin/mcp-chrome) · [mcp-chrome-bridge](https://www.npmjs.com/package/mcp-chrome-bridge) (MIT)
- Optional patch is a **local derivative** of compiled dist; we do not ship a forked npm tarball
- When upstream merges the factory fix: `npm run unpatch:bridge` && upgrade bridge

## License

MIT — Copyright (c) 2026 [jsonj3407-source](https://github.com/jsonj3407-source)
