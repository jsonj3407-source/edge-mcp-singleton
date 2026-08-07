# npm 发布说明

本项目只公开发布一个包：

1. `edge-mcp-bridge`：用户全局安装的 Native Host 与 CLI。

`edge-mcp-shared` 是仓库内部的私有工作区模块。构建时会把它的自包含运行时复制到
`edge-mcp-bridge` 的 `dist/vendor` 中，不单独发布或安装。

公开 npm 包可以免费发布。未加 scope 的包名全局唯一；截至 2026-08-07，npm 官方仓库中
未查询到 `edge-mcp-bridge`，但只有成功发布后才会被账号占用。私有包是否收费取决于 npm 当前套餐。

## 发布门禁

当前本机 HTTP/MCP 接口尚未实现客户端鉴权，因此只能执行构建、打包和
`npm publish --dry-run`。完成鉴权与发布复核前，不应执行真实 `npm publish`。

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

## 正式发布顺序

只有在安全门禁解除并再次获得明确发布批准后，才执行：

```bash
cd app/native-server
npm publish --registry https://registry.npmjs.org/
```

发布后的同一版本不能覆盖；修复后需要递增版本号，再发布新版本。
