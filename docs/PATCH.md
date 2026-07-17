# Bridge patch for `mcp-chrome-bridge` (**required** until upstream merges)

Local, reversible transform of the **Edge/Chrome-registered** `mcp-chrome-bridge` package
(`dist/mcp/mcp-server.js`) — resolve path from Native Messaging Host manifest, **not** only `npm root -g`.

Why required: see [POSTMORTEM-2026-07-17.md](./POSTMORTEM-2026-07-17.md). Sidecar alone is not enough after a day of Cursor MCP reconnects.

Inspired by upstream (MIT):

- https://github.com/hangwin/mcp-chrome/issues/345  
- https://github.com/hangwin/mcp-chrome/pull/301  
- https://github.com/hangwin/mcp-chrome/pull/346  

**This is not an official release.** Prefer the **sidecar** (`launcher.mjs`) for Cursor/Codex multi-window use. Use the patch when you want Native Host HTTP (`:12306`) to accept multiple MCP transports without the singleton error.

## What it changes

Upstream `getMcpServer()` caches one `Server` instance. A second HTTP/SSE `initialize` then fails with `Already connected to a transport` (or orphans the first session).

The patch turns `getMcpServer()` into a **per-call factory** (same idea as PR #301/#346). Call sites in `dist/server/index.js` stay unchanged.

Allowlist: see `patches/SUPPORTED_VERSIONS.json` (currently `1.0.31`).

## Apply

```bash
npm i -g mcp-chrome-bridge@1.0.31   # recommended pinned version
npm run patch:bridge
# npm run patch:bridge -- --dry-run
# npm run patch:bridge -- --force   # unsupported versions; at your own risk
```

Then restart the browser extension / Native Host.

`doctor` should report `bridge_patched: true`.

## Undo

```bash
npm run unpatch:bridge
```

Or reinstall:

```bash
npm i -g mcp-chrome-bridge@latest
```

When upstream merges a factory fix into npm, **unpatch and upgrade**, then you can drop this step.

## License note

`mcp-chrome-bridge` is MIT (author hangye / hangwin). This patch is a local derivative modification for your machine; we do not redistribute a forked npm package. Keep upstream copyright notices intact.
