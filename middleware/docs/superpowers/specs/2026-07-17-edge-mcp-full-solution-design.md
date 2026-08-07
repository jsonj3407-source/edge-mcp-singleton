# Design: edge-mcp-singleton as a full multi-session Edge MCP solution

**Date:** 2026-07-17  
**Status:** Approved for implementation planning  
**Repo:** https://github.com/jsonj3407-source/edge-mcp-singleton

## Goal

Turn this repository from a sidecar-only workaround into a **complete, installable solution** for using [hangwin/mcp-chrome](https://github.com/hangwin/mcp-chrome) / `mcp-chrome-bridge` with **multiple Cursor / Codex / Claude MCP sessions**, without forking the upstream monorepo.

Upstream still has the single-transport limitation open ([#321](https://github.com/hangwin/mcp-chrome/issues/321), [#345](https://github.com/hangwin/mcp-chrome/issues/345); PRs [#295](https://github.com/hangwin/mcp-chrome/pull/295) / [#301](https://github.com/hangwin/mcp-chrome/pull/301) / [#346](https://github.com/hangwin/mcp-chrome/pull/346) not merged). npm `mcp-chrome-bridge@1.0.31` still uses a singleton `McpServer`.

## Non-goals

- Do not vendor or fork the full `hangwin/mcp-chrome` tree into this repo.
- Do not ship or auto-install the browser extension binary (store / policy constraints).
- Do not claim to be the official Chrome MCP project.
- Do not remove the existing sidecar gateway; it remains the default safe path.

## Architecture

```
Cursor / Codex / Claude (stdio MCP clients)
        │
        ▼
edge-mcp-singleton launcher.mjs / stdio-shim.mjs
        │ TCP IPC :12308 (queued callTool)
        ▼
gateway.mjs (one HTTP MCP client)
        │
        ▼
mcp-chrome-bridge Native Host :12306/mcp
  [optional: PR #346-style patch on global dist]
        │
        ▼
Edge / Chrome extension + browser
```

| Mode                          | How to get it          | MCP entry                                  | When to use                                                                                                                                      |
| ----------------------------- | ---------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Sidecar (default)**         | One-click install      | `node …/launcher.mjs`                      | Always works while upstream is unfixed; multiple stdio clients share one HTTP connection                                                         |
| **Patched bridge (optional)** | Explicit patch install | Direct bridge stdio/HTTP _or_ keep sidecar | After successful patch; fewer layers if clients talk to `:12306` directly; still recommend sidecar for multi-stdio Cursor windows until verified |

Both modes must be documented and scripted. Patch failure must leave sidecar usable.

## Install surfaces (both required)

### 1. One-click install (sidecar path)

**Windows (primary):** `scripts/install.ps1`  
**Unix skeleton:** `scripts/install.sh`

Steps:

1. Check Node.js ≥ 20.
2. `npm install -g mcp-chrome-bridge`.
3. Register Native Host for Edge on Windows (`mcp-chrome-bridge register --browser edge`); document Chrome as secondary.
4. `npm install` in this repo.
5. Run `scripts/configure.mjs` to write Cursor (`%USERPROFILE%\.cursor\mcp.json`) and optionally Codex (`%USERPROFILE%\.codex\config.toml`) snippets pointing at absolute `launcher.mjs`.
6. Run `scripts/doctor.mjs` and print clear next steps for **manual extension install**.
7. Point users at `npm run probe` success lines: `PROBE_OK` / `CONCURRENT_OK` / `STDIO_PROBE_OK`.

`package.json` scripts (examples):

- `npm run setup` → platform-appropriate install entry
- `npm run doctor`
- `npm run configure`
- existing `probe*` scripts unchanged

### 2. Patch install (optional B layer)

Scripts:

- `scripts/patch-bridge.mjs` — locate global `mcp-chrome-bridge`, backup targets, apply patch derived from upstream PR #346 against **published `dist`** (not TypeScript source).
- `scripts/unpatch-bridge.mjs` — restore from backup.

Assets:

- `patches/` — version-aware patch or transform for known versions (at least `1.0.31`); refuse or warn on unknown versions instead of silent breakage.
- `docs/PATCH.md` — when to patch, how to verify multi-HTTP clients, how to unpatch after upstream merge + `npm i -g mcp-chrome-bridge@latest`.

Behavior:

- Patch replaces singleton `getMcpServer()` with per-session factory pattern on compiled JS under the global package.
- Preserve MIT attribution; document derivative change in README / PATCH.md.
- After patch, doctor should report `bridge_patched: true|false`.
- Sidecar remains supported and recommended as default MCP entry even when patched, until users explicitly opt into direct HTTP.

## New / changed layout

```
scripts/
  install.ps1
  install.sh
  doctor.mjs
  configure.mjs
  patch-bridge.mjs
  unpatch-bridge.mjs
patches/
  (bridge dist transforms / .patch files + version manifest)
templates/
  cursor-mcp.edge-mcp.json
  codex-edge-mcp.toml.snippet
docs/
  INSTALL.md
  PATCH.md
  superpowers/specs/2026-07-17-edge-mcp-full-solution-design.md
README.md          # English (GitHub default)
README.zh-CN.md    # Chinese
README.ja.md       # Japanese
```

Existing `*.mjs` gateway code stays the core runtime; scripts wrap it.

## Trilingual README

| File              | Audience                             |
| ----------------- | ------------------------------------ |
| `README.md`       | English default for GitHub discovery |
| `README.zh-CN.md` | Chinese full mirror                  |
| `README.ja.md`    | Japanese full mirror                 |

Rules:

- Same section order and facts in all three.
- Top-of-file language switcher links.
- Keep technical commands identical (paths may note Windows vs Unix).

### Star-oriented content (honest, not spammy)

Include in all three READMEs:

1. **Pain-first title/subtitle** — multi-session `Already connected to a transport` / second window kills the first.
2. **Comparison table** — upstream PR pending vs this repo usable today (sidecar + optional patch).
3. **Quick Start** — one Windows command for sidecar install; separate short block for patch install.
4. **Badges** — MIT, Node ≥ 20, links to upstream issues.
5. **ASCII architecture** (GIF optional later if assets exist).
6. **“Not a fork” / compliance** — depends on upstream MIT packages; optional local patch; retire patch when upstream merges.
7. **One clear CTA** — star if this saved multi-window MCP pain (no fake metrics).

Avoid: emoji spam, fake download counts, claiming ownership of Chrome MCP.

## Platform priority

| Priority | Scope                                                                              |
| -------- | ---------------------------------------------------------------------------------- |
| P0       | Windows + Microsoft Edge + Cursor + Codex config                                   |
| P1       | Document Chrome on Windows                                                         |
| P2       | `install.sh` skeleton + docs for macOS/Linux (register flags as upstream supports) |

## Verification

- `npm run probe` / `probe:concurrent` / `probe:stdio` remain green on sidecar path.
- `doctor` exits non-zero with actionable messages when `:12306` or extension missing.
- Patch path: dry-run / backup / apply / doctor flag / unpatch round-trip on a known version.
- Configure is idempotent: does not wipe unrelated `mcpServers` entries; merges `edge-mcp` key.

## Risks and mitigations

| Risk                                         | Mitigation                                                                            |
| -------------------------------------------- | ------------------------------------------------------------------------------------- |
| Global npm layout differs (nvm, fnm, prefix) | Resolve via `npm root -g` + `require.resolve` / `which`; doctor explains if not found |
| Patch breaks after bridge update             | Version gate + unpatch; sidecar default                                               |
| Users think extension is auto-installed      | Install scripts print explicit manual step                                            |
| Trilingual drift                             | Same outline; EN is source of truth for structure                                     |

## Success criteria

1. A second machine can follow README Quick Start (sidecar) and get tools without hand-editing gateway code.
2. Patch install is a documented optional second path with backup/unpatch.
3. EN / zh-CN / ja READMEs ship together with star-oriented framing.
4. Repo still clearly positions as companion to upstream, not a replacement monorepo.
