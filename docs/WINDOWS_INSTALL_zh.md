# windows 安装指南 🔧

Edge MCP Bridge 在windows电脑的详细安装和配置步骤

## 📋 安装

1. **从当前仓库构建或获取浏览器扩展**

2. **加载浏览器扩展并复制 MCP 配置**

确保电脑上已经安装 Node.js 20 或更高版本。加载扩展后，复制弹窗中的 MCP 配置并导入
客户端。配置中的 `npx` 会在首次启动时自动下载同版本 Bridge 并完成用户级注册。

不需要手动执行 `npm install -g` 或 `register`。

3. **确认扩展已加载**
   - 打开 Chrome 并访问 `chrome://extensions/`
   - 启用"开发者模式"
   - 点击"加载已解压的扩展程序"，选择 `your/dowloaded/extension/folder`
   - 点击插件图标打开插件，点击连接即可看到mcp的配置
     <img width="475" alt="截屏2025-06-09 15 52 06" src="https://github.com/user-attachments/assets/241e57b8-c55f-41a4-9188-0367293dc5bc" />

4. **在 MCP 客户端中使用**

优先复制扩展生成的 stdio 配置：

<img width="675" alt="截屏2025-06-11 15 00 29" src="https://github.com/user-attachments/assets/6631e9e4-57f9-477e-b708-6a285cc0d881" />

查看工具列表，如果能列出工具，说明已经可以使用了

<img width="672" alt="截屏2025-06-11 15 14 55" src="https://github.com/user-attachments/assets/d08b7e51-3466-4ab7-87fa-3f1d7be9d112" />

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

## 🚀 安装和连接问题

### 快速诊断

如果遇到问题，运行诊断工具：

```bash
edge-mcp-bridge doctor
```

自动修复常见问题：

```bash
npx --yes --package edge-mcp-bridge@1.0.31 edge-mcp-bridge doctor --fix
```

### 点击扩展的连接按钮后如果没连接成功

1. **检查 npx 缓存中的 Bridge 是否可启动**

```bash
npx --yes --package edge-mcp-bridge@1.0.31 edge-mcp-bridge -V
```

<img width="612" alt="截屏2025-06-11 15 09 57" src="https://github.com/user-attachments/assets/59458532-e6e1-457c-8c82-3756a5dbb28e" />

2. **检查清单文件是否已放在正确目录**

路径：C:\Users\xxx\AppData\Roaming\Google\Chrome\NativeMessagingHosts

3. **检查日志**

日志现在存储在用户目录：`%LOCALAPPDATA%\edge-mcp-bridge\logs\`

例如：`C:\Users\xxx\AppData\Local\edge-mcp-bridge\logs\`

<img width="804" alt="截屏2025-06-11 15 09 41" src="https://github.com/user-attachments/assets/ce7b7c94-7c84-409a-8210-c9317823aae1" />

4. **Node.js 路径问题**

如果使用 Node 版本管理器（nvm-windows、volta、fnm），可以设置环境变量：

```cmd
set EDGE_MCP_NODE_PATH=C:\path\to\your\node.exe
```

或者运行 `edge-mcp-bridge doctor --fix` 自动写入当前 Node 路径。
