# Edge MCP Bridge 安装指南

`edge-mcp-bridge` 安装时不会自动修改浏览器配置或系统注册表。安装完成后，需要使用扩展自己的 Extension ID 显式注册 Native Messaging Host。

## 1. 安装

需要 Node.js 20 或更高版本：

```bash
npm install -g edge-mcp-bridge
```

确认 CLI 可用：

```bash
edge-mcp-bridge --help
```

## 2. 获取 Extension ID

安装浏览器扩展并打开欢迎页，复制页面显示的 32 位 Extension ID。ID 只能包含小写字母 `a` 到 `p`。

不要使用上游项目的固定 ID。不同安装方式可能产生不同 ID，应以当前浏览器扩展页面显示的值为准。

## 3. 显式注册

为 Edge 注册一个扩展 ID：

```bash
edge-mcp-bridge register --browser edge --extension-id <extension-id>
```

为 Chrome 注册：

```bash
edge-mcp-bridge register --browser chrome --extension-id <extension-id>
```

同时为 Chrome、Chromium 和 Edge 注册：

```bash
edge-mcp-bridge register --browser all --extension-id <extension-id>
```

同一 Native Host 可以允许多个扩展 ID：

```bash
edge-mcp-bridge register --browser all --extension-id <edge-extension-id> <chrome-extension-id>
```

也可以通过环境变量提供逗号分隔的 ID，然后省略命令行中的 `--extension-id`：

```bash
# macOS/Linux
export EDGE_MCP_EXTENSION_IDS='<edge-extension-id>,<chrome-extension-id>'
edge-mcp-bridge register --browser all
```

```powershell
# Windows PowerShell
$env:EDGE_MCP_EXTENSION_IDS='<edge-extension-id>,<chrome-extension-id>'
edge-mcp-bridge register --browser all
```

默认执行用户级注册，不需要管理员权限。只有明确需要所有用户共享时，才使用系统级注册：

```bash
# macOS/Linux
sudo edge-mcp-bridge register --system --browser all --extension-id <extension-id>
```

```powershell
# Windows：在管理员 PowerShell 中运行
edge-mcp-bridge register --system --browser all --extension-id <extension-id>
```

注册完成后，重启对应浏览器或重新加载扩展。

## 4. 诊断与修复

检查所有受支持浏览器：

```bash
edge-mcp-bridge doctor --browser all
```

尝试修复用户级注册时，仍需提供正确的 Extension ID：

```bash
edge-mcp-bridge doctor --fix --browser edge --extension-id <extension-id>
```

导出默认脱敏的诊断报告：

```bash
edge-mcp-bridge report --browser all --output edge-mcp-report.md
```

macOS/Linux 遇到启动脚本执行权限问题时，可以运行：

```bash
edge-mcp-bridge fix-permissions
```

## 安全与发布门禁

`edge-mcp-bridge@1.0.29` 已公开发布。本项目明确采用无客户端认证的回环信任模型：本机
HTTP/MCP 接口固定监听 `127.0.0.1`，只用于同一台受信任设备上的客户端。不要通过端口
转发、反向代理、共享主机或 `0.0.0.0` 监听把它暴露到局域网或公网。工具审批仍由 MCP
客户端负责。

后续版本的发布检查与单包发布流程见
[`docs/NPM_PUBLISHING_zh.md`](../../docs/NPM_PUBLISHING_zh.md)。
