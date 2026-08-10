# Postmortem: morning OK → afternoon `Already connected`

> **Status: superseded.** This incident describes the former upstream bridge and runtime patch.
> The owned `edge-mcp-bridge@1.0.29` now creates one MCP Server per session in source code. The
> middleware only verifies that capability and never modifies an installed npm package.

**Date:** 2026-07-17  
**Symptom:** Cursor `edge-mcp` worked earlier in the day, then failed with Native Host  
`Already connected to a transport` / MCP client timeouts.

## What actually broke

This was **not** a random Cursor bug. It was a predictable lifecycle failure:

1. Edge Native Host (`:12306`) runs from the path in  
   `%LOCALAPPDATA%\Microsoft\Edge\User Data\NativeMessagingHosts\com.chromemcp.nativehost.json`  
   On this machine that was  
   `C:\Users\1\tools\mcp-chrome-bridge\...` — **not** `npm root -g`.
2. Unpatched `mcp-chrome-bridge` keeps a **singleton** MCP `Server`. Only one HTTP transport may connect.
3. Our sidecar gateway holds that one transport all day.
4. Cursor repeatedly stops/starts `edge-mcp` stdio (logs showed many reconnects: morning → afternoon). Launchers come and go; the gateway process can die or drop its HTTP client **without** the Native Host clearing its transport.
5. Next gateway/`probe` tries `initialize` again → Host still believes a transport is connected → **Already connected**.
6. Morning worked because the Host was fresh (first clean session). Afternoon failed after the session became orphaned.

## Wrong lessons we almost took

| Symptom fix               | Why insufficient                                                                                    |
| ------------------------- | --------------------------------------------------------------------------------------------------- |
| Only restart Cursor       | Host still holds stale transport                                                                    |
| Only kill gateway         | Same                                                                                                |
| Patch `npm root -g` only  | **Wrong package tree** — Edge never loaded it                                                       |
| Treat patch as “optional” | Sidecar alone assumes one immortal HTTP client; that assumption fails after a day of MCP reconnects |

## Lasting prevention (current)

1. **Source of truth for bridge path** = Native Messaging Host manifest (Edge/Chrome), not only `npm root -g`.
2. Install the owned `edge-mcp-bridge`; `doctor` **hard-fails** if its built-in multi-session factory is missing.
3. **Gateway self-heal**: after stale-transport retry fails, restart only a verified owned Native Host listener on `:12306`, then reconnect.
4. Never rewrite files under a global package installation.

## Verification

- `npm run doctor` → `bridge_multi_session: yes` for the **registered** path
- `npm run probe` / `probe:concurrent` → OK after forced gateway kill + Host kill cycles
- Reconnect Cursor MCP repeatedly without needing manual extension clicks
