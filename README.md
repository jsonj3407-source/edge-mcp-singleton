# edge-mcp-singleton

让 **多个 Cursor / Claude Desktop MCP 会话** 共享 **一条** 到 `mcp-chrome-bridge` Native Host（`127.0.0.1:12306`）的 HTTP 连接，避免 `Already connected to a transport`。

适用于 Windows + Microsoft Edge + [mcp-chrome-bridge](https://www.npmjs.com/package/mcp-chrome-bridge) 扩展方案。

## 背景

`mcp-chrome-bridge` 的 Native Host 在 HTTP 层只接受 **一个** MCP transport。每开一个 Cursor 窗口就会再起一个 `mcp-server-stdio.js`，第二个起就会失败。

社区里已有大量讨论与上游修复方向，例如：

- [hangwin/mcp-chrome#321](https://github.com/hangwin/mcp-chrome/issues/321) — 多会话 `Already connected`
- [hangwin/mcp-chrome#345](https://github.com/hangwin/mcp-chrome/issues/345) — 同类问题汇总
- 上游 PR [#295](https://github.com/hangwin/mcp-chrome/pull/295) / [#346](https://github.com/hangwin/mcp-chrome/pull/346) — 在 **服务端** 为每个 session 创建独立 `McpServer` 实例

本仓库走的是 **客户端侧车（sidecar）** 方案：**不修改、不 fork 上游 npm 包**，通过一个本地 IPC 网关独占 `:12306`，多个 stdio MCP 客户端经 `127.0.0.1:12308` 排队调用 `callTool`。

| 方案 | 改动位置 | 多 stdio 会话 |
|------|----------|---------------|
| 上游 PR #346 | Native Host HTTP 服务 | 每 session 独立 Server |
| **edge-mcp-singleton** | 本地 Node 网关 + stdio shim | 共享一条 HTTP，IPC 串行队列 |

## 架构

```
Cursor 窗口 A ──stdio──┐
Cursor 窗口 B ──stdio──┼── launcher.mjs / stdio-shim.mjs
Cursor Agent  ──stdio──┘         │
                                 │ TCP IPC :12308
                                 ▼
                          gateway.mjs（单例）
                                 │
                                 │ 唯一 HTTP MCP
                                 ▼
                    mcp-chrome-bridge Native Host :12306
                                 │
                                 ▼
                         Edge 扩展 / 浏览器
```

- `listTools`：stdio shim 本地返回 `chrome-mcp-shared` 的 `TOOL_SCHEMAS`（不占用 HTTP 连接）
- `callTool`：经 IPC 进入 gateway，**串行队列** 后转发到 Native Host

## 前置条件

1. 已安装 **mcp-chrome-bridge** 并注册 Native Host（扩展 + `mcp-chrome-bridge register` 或等价步骤）
2. Native Host 在 `http://127.0.0.1:12306/mcp` 可访问
3. **Node.js ≥ 20**

## 安装

```bash
git clone https://github.com/jsonj3407-source/edge-mcp-singleton.git
cd edge-mcp-singleton
npm install
```

## Cursor 配置

编辑 `%USERPROFILE%\.cursor\mcp.json`（路径按系统调整）：

```json
{
  "mcpServers": {
    "edge-mcp": {
      "type": "stdio",
      "command": "node",
      "args": ["C:/path/to/edge-mcp-singleton/launcher.mjs"]
    }
  }
}
```

注意：

- 只保留 **一个** 指向 Chrome/Edge MCP 的 stdio 入口（不要同时配 `streamable-mcp-server` 与原始 `mcp-server-stdio.js`）
- 改完后 **完全重启 Cursor**（或重载 MCP）

## 自检

```bash
npm run probe              # 网关 IPC + ping + get_windows_and_tabs
npm run probe:concurrent   # 5 路并发 IPC（应全部成功）
npm run probe:stdio        # 模拟 Cursor stdio 全链路
```

成功时最后一行应为 `PROBE_OK` / `CONCURRENT_OK` / `STDIO_PROBE_OK`。

## 环境变量

| 变量 | 默认 | 说明 |
|------|------|------|
| `EDGE_MCP_HTTP_URL` | `http://127.0.0.1:12306/mcp` | Native Host MCP 端点 |
| `EDGE_MCP_GATEWAY_PORT` | `12308` | 本地 IPC 端口 |

## 故障恢复

1. **Cursor 显示 Not connected** — 确认 `mcp.json` 使用 `launcher.mjs` 且带 `"type": "stdio"`；重启 Cursor
2. **Already connected to a transport** — 关掉多余的 `mcp-server-stdio` / 旧 gateway；任务管理器结束残留 `node gateway.mjs`
3. **gateway start timeout** — Native Host 未起来：先确认 Edge 扩展与 bridge 注册正常，`:12306` 可访问
4. **EADDRINUSE :12308** — 已有 gateway 在跑，通常可忽略（launcher 会复用）

## 限制

- `callTool` 在网关内 **串行**；高并发多窗口会排队，不会并行打浏览器
- 仅覆盖 **stdio MCP 客户端**；若客户端直连 `http://127.0.0.1:12306`，仍受 Native Host 单连接限制
- 依赖上游 `chrome-mcp-shared` 工具 schema；上游增删工具时需更新依赖版本

## License

MIT — Copyright (c) 2026 [jsonj3407-source](https://github.com/jsonj3407-source)

## 相关链接

- [mcp-chrome-bridge on npm](https://www.npmjs.com/package/mcp-chrome-bridge)
- [chrome-mcp-windows-survival-guide](https://github.com/MankhongGarden/chrome-mcp-windows-survival-guide) — Windows 踩坑文档
