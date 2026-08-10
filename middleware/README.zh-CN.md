# Edge MCP 中间通道

[English](./README.md) | [简体中文](./README.zh-CN.md) | [日本語](./README.ja.md)

`middleware/` 是自有 `edge-mcp-bridge` 的可选多客户端兼容层。它让多个仅支持 stdio
的 Cursor、Codex 或其他 MCP 客户端共享一条到 `http://127.0.0.1:12306/mcp` 的连接，
并按顺序转发工具调用。

它不依赖 `mcp-chrome-bridge` 或 `chrome-mcp-shared`，也不会修改全局 npm 包。旧版本的
多会话补丁已经内置到 `edge-mcp-bridge@1.0.29` 源码中。

## 架构

```text
多个 MCP stdio 客户端
        |
        v
launcher.mjs -> IPC 127.0.0.1:12308 -> gateway.mjs
                                             |
                                             v
                              edge-mcp-bridge 127.0.0.1:12306
                                             |
                                             v
                                      自有浏览器扩展
```

## 安装

先从仓库根目录安装发布扩展，并记下欢迎页显示的 Extension ID。然后：

```powershell
cd middleware
powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1 -ExtensionId <extension-id>
```

macOS / Linux：

```bash
cd middleware
bash scripts/install.sh --extension-id <extension-id>
```

安装器会固定安装 `edge-mcp-bridge@1.0.29`、注册自有扩展、安装中间通道依赖、写入
Cursor/Codex 配置，并验证 Bridge 中已经包含多会话工厂。

## 命令

| 命令                       | 作用                                         |
| -------------------------- | -------------------------------------------- |
| `npm run configure`        | 写入 Cursor/Codex MCP 配置                   |
| `npm run verify:bridge`    | 只读验证自有 Bridge 和多会话实现             |
| `npm run patch:bridge`     | 兼容旧命令，等同于 `verify:bridge`，不改文件 |
| `npm run doctor`           | 检查 Node、Native Host、端口与 Bridge        |
| `npm run recover`          | 重启中间通道和 Native Host 连接              |
| `npm run probe`            | 验证端到端 MCP 调用                          |
| `npm run probe:concurrent` | 并发提交 5 个工具调用                        |

## 安全边界

- HTTP 与 IPC 仅使用 `127.0.0.1`。
- 中间通道不提供新的 MCP 权限；工具审批仍由客户端 harness 控制。
- `recover` 只允许处理固定的 `12306` 和 `12308` 本机端口。

## License

MIT - Copyright (c) 2026 [jsonj3407-source](https://github.com/jsonj3407-source)
