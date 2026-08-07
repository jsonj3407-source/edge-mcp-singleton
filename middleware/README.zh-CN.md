# edge-mcp-singleton

[English](./README.md) | [简体中文](./README.zh-CN.md) | [日本語](./README.ja.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Node ≥ 20](https://img.shields.io/badge/node-%3E%3D20-brightgreen)](https://nodejs.org)
[![Upstream issue #321](https://img.shields.io/badge/upstream-issue%20%23321-blue)](https://github.com/hangwin/mcp-chrome/issues/321)
[![Upstream issue #345](https://img.shields.io/badge/upstream-issue%20%23345-blue)](https://github.com/hangwin/mcp-chrome/issues/345)

**第二个 Cursor 窗口把 Edge/Chrome MCP 打挂了？**  
上游 Native Host 仍只接受一条 MCP transport（`Already connected to a transport`）。本仓库提供**可落地的完整配套**：多会话**侧车（默认）** + 可选 **bridge 补丁**——**今天就能用**，不必等上游合入。

> **不是** [hangwin/mcp-chrome](https://github.com/hangwin/mcp-chrome) 的官方 fork。依赖其 MIT 的 `mcp-chrome-bridge` 与浏览器扩展。浏览器能力请 star 上游；若多窗口 MCP 终于可用，欢迎 star 本仓库。

## 为什么需要

| 方案                                                                                                                    | 状态                   | 多 Cursor / Codex 会话                                                |
| ----------------------------------------------------------------------------------------------------------------------- | ---------------------- | --------------------------------------------------------------------- |
| 上游 PR [#301](https://github.com/hangwin/mcp-chrome/pull/301) / [#346](https://github.com/hangwin/mcp-chrome/pull/346) | 仍未合并               | Native Host 每 session 独立 Server                                    |
| **本仓库（侧车）**                                                                                                      | **现在可用**           | 独占一条 `:12306` HTTP，IPC 排队多 stdio                              |
| **本仓库（bridge 补丁）**                                                                                               | **必需**（上游合入前） | 打在 **Edge 注册的** `mcp-chrome-bridge` 上（不是只打 `npm root -g`） |

## 架构

```
Cursor / Codex  ──stdio──►  launcher.mjs（侧车）
                               │ IPC :12308
                               ▼
                          gateway.mjs  ──HTTP──►  mcp-chrome-bridge :12306
                                                    │  [可选补丁]
                                                    ▼
                                              Edge / Chrome 扩展
```

## 快速开始（一键侧车）

### Windows + Edge（推荐）

```powershell
git clone https://github.com/jsonj3407-source/edge-mcp-singleton.git
cd edge-mcp-singleton
powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1
```

安装脚本**默认会给 Edge 实际注册的 bridge 打补丁**（必需）。仅在明确知道风险时用 `-SkipPatch`。

若下午又出现 `Already connected`：见 [docs/POSTMORTEM-2026-07-17.md](./docs/POSTMORTEM-2026-07-17.md)，执行 `npm run recover`。

### 然后（必须手动）

1. 安装**上游浏览器扩展**：https://github.com/hangwin/mcp-chrome
2. 连接扩展，确保 `http://127.0.0.1:12306/mcp` 可用
3. 完全重启 Cursor / Codex
4. `npm run probe` → 看到 **`PROBE_OK`**

完整步骤：[docs/INSTALL.md](./docs/INSTALL.md) · 补丁说明：[docs/PATCH.md](./docs/PATCH.md)

## Cursor / Codex

安装脚本会执行 `npm run configure`：

- Cursor：`~/.cursor/mcp.json` → `edge-mcp` → `launcher.mjs`
- Codex：`~/.codex/config.toml` → `[mcp_servers.edge-mcp]`

模板见 `templates/`

## 脚本

| 命令                               | 作用                                          |
| ---------------------------------- | --------------------------------------------- |
| `npm run setup:win` / `setup:unix` | 一键安装                                      |
| `npm run configure`                | 仅写入 MCP 配置                               |
| `npm run doctor`                   | 检查 Node / bridge / 端口 / 补丁标记          |
| `npm run patch:bridge`             | 给 **Edge 注册路径** 打补丁（上游修好前必需） |
| `npm run unpatch:bridge`           | 从备份还原 bridge                             |
| `npm run recover`                  | 清 Host 僵死会话并重启网关                    |
| `npm run probe`                    | 侧车自检 → `PROBE_OK`                         |

## 环境变量

| 变量                    | 默认                         | 含义                       |
| ----------------------- | ---------------------------- | -------------------------- |
| `EDGE_MCP_HTTP_URL`     | `http://127.0.0.1:12306/mcp` | Native Host MCP 地址       |
| `EDGE_MCP_GATEWAY_PORT` | `12308`                      | 侧车 IPC 端口              |
| `EDGE_MCP_NODE`         | （自动）                     | 安装脚本强制指定 Node ≥ 20 |

## 合规说明

- 上游：[hangwin/mcp-chrome](https://github.com/hangwin/mcp-chrome) · [mcp-chrome-bridge](https://www.npmjs.com/package/mcp-chrome-bridge)（MIT）
- 可选补丁为对本机已安装 dist 的**衍生修改**；不重新发包 fork 版 npm
- 上游合入工厂修复后：`npm run unpatch:bridge` 并升级 bridge

## License

MIT — Copyright (c) 2026 [jsonj3407-source](https://github.com/jsonj3407-source)
