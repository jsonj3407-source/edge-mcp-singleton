# Edge MCP Extension

Browser extension for Edge MCP Bridge. It connects the user's existing Chromium browser session to
the local Native Messaging host and exposes browser automation through MCP.

## Development

Requires Node.js 20 or newer.

```bash
npm install
npm test
npm run build
```

The unpacked production extension is written to `.output/chrome-mv3`.

## Packaging

```bash
npm run zip
```

The versioned archive is written to `.output/edge-mcp-extension-<version>-chrome.zip`. The canonical
repository release is `releases/chrome-extension/latest/edge-mcp-extension-latest.zip`.
