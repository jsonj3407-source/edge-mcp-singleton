# Multi-session support is built in

This path is retained for links from older installations. No local patch is required or supported.

`edge-mcp-bridge@1.0.29` creates a new MCP Server for each HTTP/SSE session. The implementation is
maintained in `app/native-server/src/mcp/mcp-server.ts` and is covered by tests that connect separate
transports and verify that responses remain isolated.

Use the read-only verification command:

```bash
npm run verify:bridge
```

For backward compatibility, `npm run patch:bridge` and `npm run unpatch:bridge` execute the same
verification. They do not copy, edit, or delete files from a global npm package.
