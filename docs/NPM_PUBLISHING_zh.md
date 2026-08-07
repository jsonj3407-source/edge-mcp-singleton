# npm 发布说明

本项目只公开发布一个包：

1. `edge-mcp-bridge`：用户全局安装的 Native Host 与 CLI。

`edge-mcp-shared` 是仓库内部的私有工作区模块。构建时会把它的自包含运行时复制到
`edge-mcp-bridge` 的 `dist/vendor` 中，不单独发布或安装。

公开 npm 包可以免费发布。`edge-mcp-bridge@1.0.29` 已于 2026-08-07 发布到
[npm 官方仓库](https://www.npmjs.com/package/edge-mcp-bridge)，`latest` 当前指向 `1.0.29`。
未加 scope 的包名全局唯一；后续修复必须递增版本号，不能覆盖已发布版本。

## 当前安全状态

本项目采用无客户端鉴权的回环信任模型。本机 HTTP/MCP 接口固定监听 `127.0.0.1`，只支持
同一台受信任设备上的客户端。MCP harness 继续负责工具审批。不要通过端口转发、反向代理、
共享主机或 `0.0.0.0` 监听把服务暴露到局域网或公网。

## 后续版本门禁

发布前必须确认：

- 使用 Node.js 20 或 22。
- 扩展与 Native Host 构建成功，测试通过。
- `npm audit --omit=dev --registry https://registry.npmjs.org/` 为 0。
- tarball 不包含密钥、`node_path.txt`、源码映射或安装期注册脚本。
- tarball 包含 `dist/vendor/edge-mcp-shared/index.js`，且 package dependencies 不引用
  `edge-mcp-shared`。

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

## 正式发布

只有在发布检查通过并再次获得明确发布批准后，才执行：

```bash
cd app/native-server
npm publish --registry https://registry.npmjs.org/
```

发布后的同一版本不能覆盖；修复后需要递增版本号，再发布新版本。
