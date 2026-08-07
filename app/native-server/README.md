# Edge MCP Bridge Native Host

`edge-mcp-bridge` is the Native Messaging and local MCP service used by the
Edge MCP Bridge browser extension.

## Requirements

- Node.js 20 or newer
- Chrome, Chromium, or Microsoft Edge

## Install

```bash
npm install -g edge-mcp-bridge
```

Installation does not modify browser manifests or the Windows registry. Register the host
explicitly with the ID shown on the extension welcome page:

```bash
edge-mcp-bridge register --extension-id <extension-id> --detect
```

Register a specific browser with `--browser chrome`, `--browser chromium`, or `--browser edge`.
Use `--browser all` to register all three. Multiple extension IDs can be passed after one
`--extension-id` option, which is useful when Chrome and Edge distribute different builds:

```bash
edge-mcp-bridge register --extension-id <chrome-id> <edge-id> --browser all
```

For automated environments, set a comma-separated `EDGE_MCP_EXTENSION_IDS` value instead:

```bash
EDGE_MCP_EXTENSION_IDS=<extension-id> edge-mcp-bridge register --detect
```

System-level registration requires an elevated shell:

```bash
edge-mcp-bridge register --extension-id <extension-id> --browser edge --system
```

## Diagnose

```bash
edge-mcp-bridge doctor
edge-mcp-bridge report
```

## Security Status

Version `1.0.29` is publicly available on npm. The local HTTP/MCP endpoint is bound to the
loopback interface but does not yet authenticate clients. Keep it on loopback and do not expose
it through port forwarding, a reverse proxy, or a shared host. MCP tool approval in the client
does not authenticate callers that can reach the local endpoint.

## License

MIT. The package preserves the original upstream copyright notice required by the license.
