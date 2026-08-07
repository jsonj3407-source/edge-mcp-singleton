# npm 发布说明

本项目公开发布两个包：

1. `edge-mcp-shared`：扩展与 Native Host 的共享运行时契约。
2. `edge-mcp-bridge`：用户全局安装的 Native Host 与 CLI。

公开 npm 包可以免费发布。未加 scope 的包名全局唯一；截至 2026-08-06，npm 官方仓库中
未查询到这两个名称，但只有成功发布后才会被账号占用。私有包是否收费取决于 npm 当前套餐。

## 发布门禁

当前本机 HTTP/MCP 接口尚未实现客户端鉴权，因此只能执行构建、打包和
`npm publish --dry-run`。完成鉴权与发布复核前，不应执行真实 `npm publish`。

发布前必须确认：

- 使用 Node.js 20 或 22。
- 扩展与 Native Host 构建成功，测试通过。
- `npm audit --omit=dev --registry https://registry.npmjs.org/` 为 0。
- tarball 不包含密钥、`node_path.txt`、源码映射或安装期注册脚本。
- `edge-mcp-bridge` 中的 `edge-mcp-shared` 版本与准备发布的 shared 版本一致。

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

分别检查发布内容：

```bash
cd packages/shared
npm pack --dry-run --json
npm publish --dry-run --registry https://registry.npmjs.org/

cd ../../app/native-server
npm pack --dry-run --json
npm publish --dry-run --registry https://registry.npmjs.org/
```

## 正式发布顺序

只有在安全门禁解除并再次获得明确发布批准后，才按以下顺序执行：

```bash
cd packages/shared
npm publish --registry https://registry.npmjs.org/

cd ../../app/native-server
npm publish --registry https://registry.npmjs.org/
```

shared 必须先发布，否则 npm 用户安装 bridge 时无法解析依赖。发布后的同一版本不能覆盖；
修复后需要递增版本号，再发布新版本。
