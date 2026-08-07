# Postmortem: morning OK → afternoon `Already connected`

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

## Lasting prevention (required)

1. **Source of truth for bridge path** = Native Messaging Host manifest (Edge/Chrome), not only `npm root -g`.
2. **Patch the live registered bridge by default** on install/recover; `doctor` **hard-fails** if that tree is unpatched.
3. **Gateway self-heal**: after stale-transport retry fails, restart Native Host listener on `:12306` (Edge relaunches it), then reconnect — no manual afternoon babysitting.
4. Document: multi-window sidecar ≠ immunity from Host singleton; factory patch on the **registered** package is mandatory until upstream merges.

## Verification

- `npm run doctor` → `bridge_patched: yes` for the **registered** path
- `npm run probe` / `probe:concurrent` → OK after forced gateway kill + Host kill cycles
- Reconnect Cursor MCP repeatedly without needing manual extension clicks
