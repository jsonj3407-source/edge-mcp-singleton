# edge-mcp Full Solution Implementation Plan

> **For agentic workers:** Execute inline in this session (user requested full delivery). Checkbox tracking below.

**Goal:** Ship one-click sidecar install + optional bridge patch + trilingual README so another machine/agent can install from the GitHub URL.

**Architecture:** Keep existing gateway sidecar as default. Add `scripts/` for install/doctor/configure/patch. Patch only transforms global `mcp-chrome-bridge` `dist/mcp/mcp-server.js` (PR #301-style: `getMcpServer` becomes a factory; no call-site changes).

**Tech Stack:** Node.js ≥ 20, PowerShell/Bash installers, plain ESM scripts, MIT upstream companion.

## Global Constraints

- Do not fork/vendor hangwin/mcp-chrome source tree
- Sidecar remains default MCP entry
- Patch failure must not break sidecar
- Windows + Edge P0; English README is GitHub default; zh-CN + ja mirrors
- Upstream links required in docs

### Task 1: Shared bridge helpers + doctor/configure/patch

**Files:**

- Create: `scripts/lib/bridge.mjs`
- Create: `scripts/doctor.mjs`
- Create: `scripts/configure.mjs`
- Create: `scripts/patch-bridge.mjs`
- Create: `scripts/unpatch-bridge.mjs`
- Create: `patches/SUPPORTED_VERSIONS.json`

### Task 2: Install scripts + templates + package.json

**Files:**

- Create: `scripts/install.ps1`, `scripts/install.sh`
- Create: `templates/cursor-mcp.edge-mcp.json`, `templates/codex-edge-mcp.toml.snippet`
- Modify: `package.json`

### Task 3: Docs (INSTALL, PATCH, EN/zh/ja README)

### Task 4: Verify locally + commit + push to jsonj3407-source
