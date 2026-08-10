# Middleware installation

The middleware is optional. Direct Streamable HTTP clients can use
`http://127.0.0.1:12306/mcp` without it. Install the middleware when several clients require stdio
or when one shared queue is desirable.

## Prerequisites

- Node.js 20 or later
- The repository's browser extension and its Extension ID
- `edge-mcp-bridge@1.0.29`

## Windows

```powershell
cd middleware
.\scripts\install.ps1 -Browser edge -ExtensionId <extension-id>
```

## macOS or Linux

```bash
cd middleware
bash scripts/install.sh --browser chrome --extension-id <extension-id>
```

The scripts install and register the owned bridge, install middleware dependencies, write the
Cursor/Codex MCP configuration, and run read-only bridge verification. They never patch files in a
global npm installation.

## Manual verification

```bash
npm run verify:bridge
npm run doctor
npm run probe
npm run probe:concurrent
```

Set `EDGE_MCP_BRIDGE_ROOT` only when diagnosing a nonstandard global npm installation.
