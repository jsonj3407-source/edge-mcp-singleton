# npm 发布说明

本项目只公开发布一个包：

1. `edge-mcp-bridge`：由扩展生成的版本锁定 `npx` 配置自动下载的 Native Host 与 CLI。

`edge-mcp-shared` 是仓库内部的私有工作区模块。构建时会把它的自包含运行时复制到
`edge-mcp-bridge` 的 `dist/vendor` 中，不单独发布或安装。

公开 npm 包可以免费发布。`edge-mcp-bridge@1.0.30` 已于 2026-08-19 发布到
[npm 官方仓库](https://www.npmjs.com/package/edge-mcp-bridge)，`latest` 当前指向 `1.0.30`。
未加 scope 的包名全局唯一；后续修复必须递增版本号，不能覆盖已发布版本。

## 当前安全状态

本项目采用无客户端鉴权的回环信任模型。本机 HTTP/MCP 接口固定监听 `127.0.0.1`，只支持
同一台受信任设备上的客户端。MCP harness 继续负责工具审批。不要通过端口转发、反向代理、
共享主机或 `0.0.0.0` 监听把服务暴露到局域网或公网。

## 后续版本门禁

构建、单元测试、`npm pack --dry-run` 和隔离安装都不代表可以发布。发布前必须使用同一个候选
tarball 完成真实全局升级和浏览器冷启动验证，并保留命令输出作为发布证据。

必须确认：

- 使用 Node.js 20 或 22。
- 扩展与 Native Host 构建成功，测试通过。
- `npm audit --omit=dev --registry https://registry.npmjs.org/` 为 0。
- tarball 不包含密钥、`node_path.txt`、源码映射或安装期注册脚本。
- tarball 包含 `dist/vendor/edge-mcp-shared/index.js`，且 package dependencies 不引用
  `edge-mcp-shared`。
- 候选 tarball 在隔离目录可以安装，CLI、stdio 入口和包版本正确。
- 使用空 npm 缓存、无全局安装的环境，通过候选 tarball 启动 stdio，并验证它自动完成用户级
  Native Host 注册且 stdout 只包含 MCP 协议帧。
- 关闭全部 Chrome/Edge 后，用同一个 tarball 覆盖本机上一正式版本的全局安装。
- 冷启动 Edge 并由扩展启动 Native Host；不能用交互式终端直接运行 Host 代替此检查。
- Host 实际使用 Node.js 20+，`127.0.0.1:12306/ping` 返回成功。
- MCP 初始化返回正确的服务器名和 instructions，可以发现工具，并成功调用至少一个真实浏览器
  工具（例如 `get_windows_and_tabs`）。

任一项失败都必须阻止发布：在 `dev` 修复、重新构建候选 tarball，并从隔离安装开始完整重测。

## 账号准备

```bash
npm login --registry https://registry.npmjs.org/
npm whoami --registry https://registry.npmjs.org/
```

npm 可能要求启用双因素认证或在发布时输入一次性验证码。不要把 token、密码或签名私钥
写入仓库。

## 本地预检

先构建 shared，再构建 Native Host：

```bash
pnpm --filter edge-mcp-shared build
pnpm --filter edge-mcp-bridge build
```

检查唯一公开包的发布内容：

```bash
cd app/native-server
npm pack --dry-run --json
npm publish --dry-run --registry https://registry.npmjs.org/
```

生成候选 tarball，并记录其绝对路径：

```powershell
cd "E:\Desktop\code\model\edge-mcp-singleton\app\native-server"
npm pack --registry=https://registry.npmjs.org/
```

以下示例中的 `<version>` 必须替换为候选版本，两个安装步骤必须使用同一个 `.tgz` 文件。

### 1. 隔离安装

```powershell
$candidate = "E:\Desktop\code\model\edge-mcp-singleton\app\native-server\edge-mcp-bridge-<version>.tgz"
$smokeRoot = "E:\Desktop\code\model\edge-mcp-singleton\.tmp\npm-release-smoke-<version>"
npm install --prefix $smokeRoot $candidate --ignore-scripts --no-audit --no-fund
node "$smokeRoot\node_modules\edge-mcp-bridge\dist\cli.js" --version
```

确认版本和命令正确后删除隔离测试目录。

### 2. 真实全局升级

1. 完全退出 Chrome 和 Edge，包括后台进程。
2. 记录当前全局版本：`npm list -g edge-mcp-bridge --depth=0`。
3. 执行 `npm install -g $candidate`。
4. 确认 `edge-mcp-bridge --version` 与候选版本一致。
5. 冷启动 Edge，在扩展中连接 Native Host。

运行：

```powershell
edge-mcp-bridge doctor
curl.exe --noproxy "*" --fail http://127.0.0.1:12306/ping
```

`doctor` 必须显示 Host 使用 Node.js 20+。还必须通过 stdio 客户端验证 MCP 服务器名称、
instructions、工具列表，并实际调用 `get_windows_and_tabs`。仅执行 `listTools` 不足以通过发布门禁。

### 3. 发布证据

发布批准前应报告：

- 候选版本和 tarball SHA/integrity。
- 隔离安装结果。
- 真实全局升级前后的版本。
- Edge 冷启动后 Host 实际 Node.js 路径与版本。
- `/ping` 结果、MCP 服务器名、工具数量和真实浏览器工具调用结果。
- 生产依赖审计结果。

## 正式发布

只有在发布检查通过并再次获得明确发布批准后，才执行：

```bash
cd app/native-server
npm publish --registry https://registry.npmjs.org/
```

发布后的同一版本不能覆盖；修复后需要递增版本号，再发布新版本。
