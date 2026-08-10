# Edge MCP Middleware

[English](./README.md) | [简体中文](./README.zh-CN.md) | [日本語](./README.ja.md)

`middleware/` is the optional multi-client compatibility layer for the owned
`edge-mcp-bridge`. It lets multiple stdio-only MCP clients share one connection to
`http://127.0.0.1:12306/mcp` and serializes browser tool calls.

It has no runtime dependency on `mcp-chrome-bridge` or `chrome-mcp-shared`, and it never rewrites a
global npm installation. The former multi-session patch is built into `edge-mcp-bridge@1.0.29`.

## Flow

```text
MCP stdio clients
      |
      v
launcher.mjs -> IPC 127.0.0.1:12308 -> gateway.mjs
                                           |
                                           v
                            edge-mcp-bridge 127.0.0.1:12306
                                           |
                                           v
                                  owned browser extension
```

## Install

Install the extension release from the repository root and copy its Extension ID. Then run:

```powershell
cd middleware
powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1 -ExtensionId <extension-id>
```

On macOS or Linux:

```bash
cd middleware
bash scripts/install.sh --extension-id <extension-id>
```

`npm run verify:bridge` performs a read-only check for the built-in multi-session factory.
`patch:bridge` remains as a backward-compatible alias and does not modify files.

## License

MIT - Copyright (c) 2026 [jsonj3407-source](https://github.com/jsonj3407-source)
