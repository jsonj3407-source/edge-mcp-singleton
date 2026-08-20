# CLI MCP Configuration Guide

This guide explains how to configure Codex CLI and Claude Code to connect to the Edge MCP Bridge.

## Overview

The Edge MCP Bridge exposes its MCP interface at `http://127.0.0.1:12306/mcp` (default port).
Both Codex CLI and Claude Code can connect to this endpoint to use Chrome browser control tools.

## Codex CLI Configuration

### Configuration-first stdio (Recommended)

Use the configuration copied from the extension. On Windows it has this form:

```json
{
  "mcpServers": {
    "edge-mcp-bridge": {
      "command": "cmd.exe",
      "args": [
        "/d",
        "/s",
        "/c",
        "npx",
        "--yes",
        "--package",
        "edge-mcp-bridge@1.0.31",
        "edge-mcp-stdio"
      ],
      "env": {
        "EDGE_MCP_HTTP_URL": "http://127.0.0.1:12306/mcp"
      }
    }
  }
}
```

The first launch downloads the pinned package and registers the Native Host automatically.

## Claude Code Configuration

### Configuration-first stdio

Add the following to your `~/.claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "edge-mcp-bridge": {
      "command": "cmd.exe",
      "args": [
        "/d",
        "/s",
        "/c",
        "npx",
        "--yes",
        "--package",
        "edge-mcp-bridge@1.0.31",
        "edge-mcp-stdio"
      ],
      "env": {
        "EDGE_MCP_HTTP_URL": "http://127.0.0.1:12306/mcp"
      }
    }
  }
}
```

### Direct HTTP (Advanced)

Direct HTTP can be used after the Native Host has already been initialized:

```json
{
  "mcpServers": {
    "edge-mcp-bridge": {
      "type": "streamable-http",
      "url": "http://127.0.0.1:12306/mcp"
    }
  }
}
```

On macOS and Linux, the generated configuration launches `npx` directly. The extension popup
generates the correct command for the current operating system, version, and active port.

## Verifying Connection

After configuration, the CLI tools should be able to see and use Edge MCP browser tools such as:

- `chrome_get_windows_and_tabs` - Get browser window and tab information
- `chrome_navigate` - Navigate to a URL
- `chrome_click_element` - Click on page elements
- `chrome_get_page_content` - Get page content
- And more...

## Troubleshooting

### Connection Refused

If you get "connection refused" errors:

1. Ensure the Chrome extension is installed and the native server is running
2. Check that the port matches (default: 12306)
3. Verify no firewall is blocking localhost connections
4. Run `edge-mcp-bridge doctor` to diagnose issues

### Tools Not Appearing

If MCP tools don't appear in the CLI:

1. Restart the CLI tool after configuration changes
2. Check the configuration file syntax (valid JSON)
3. Ensure the MCP server URL is accessible

### Port Conflicts

If port 12306 is already in use:

1. Set a custom port in the extension settings
2. Update the CLI configuration to match the new port
3. Run `edge-mcp-bridge update-port <new-port>` to update the stdio config

## Environment Variables

| Variable                     | Description                            | Default             |
| ---------------------------- | -------------------------------------- | ------------------- |
| `MCP_HTTP_PORT`              | HTTP port for MCP server               | 12306               |
| `EDGE_MCP_HTTP_URL`          | Loopback HTTP endpoint used by stdio   | configured endpoint |
| `MCP_ALLOWED_WORKSPACE_BASE` | Additional allowed workspace directory | (none)              |
| `EDGE_MCP_NODE_PATH`         | Override Node.js executable path       | (auto)              |
