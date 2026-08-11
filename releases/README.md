# Edge MCP Bridge Extension - Latest Release

## 🚀 快速安装

### 1. 下载扩展

下载 [edge-mcp-extension-latest.zip](/releases/chrome-extension/latest/edge-mcp-extension-latest.zip)

- 扩展版本：`1.0.0`
- 适用平台：Chrome、Chromium、Microsoft Edge（Manifest V3）
- SHA-256：`77990CD76180426546908B82596CAA9D534D73AE7DE34215966E8BBE12944923`

### 2. 安装步骤

1. 解压下载的 zip 文件
2. 打开 Chrome 浏览器
3. 地址栏输入 `chrome://extensions/`
4. 开启右上角的"开发者模式"开关
5. 点击"加载已解压的扩展程序"
6. 选择解压后的文件夹

### 3. 验证安装

- 扩展图标应该出现在浏览器工具栏
- 点击图标打开配置面板
- 确认扩展状态显示正常

## ⚙️ 配置说明

### Native Server 连接

1. 打开扩展欢迎页，复制当前安装的 Extension ID
2. 安装 Native Bridge：`npm install -g edge-mcp-bridge`
3. 注册当前扩展：`edge-mcp-bridge register --extension-id <extension-id> --detect`
4. 重新加载扩展，在 popup 中点击"连接"

Native Bridge 由浏览器通过 Native Messaging 启动，不需要用户手动运行后台服务。默认 MCP
地址为 `http://127.0.0.1:12306/mcp`。

## 🔧 故障排除

### 常见问题

1. **扩展无法加载**
   - 确保已开启开发者模式
   - 检查文件夹结构是否完整

2. **无法连接 Native Server**
   - 运行 `edge-mcp-bridge doctor --browser all`
   - 确认注册时使用的是当前安装的 Extension ID
   - 查看浏览器控制台错误信息

3. **功能异常**
   - 刷新页面重试
   - 重启浏览器
   - 重新加载扩展

## 📞 技术支持

遇到问题请：

1. 查看浏览器控制台错误信息
2. 在 GitHub Issues 中搜索相似问题
3. 提交新的 Issue 并附上详细信息

## ⚠️ 安全提醒

- 此扩展具有较高权限，请确保从可信来源下载
- 本机 MCP 服务固定监听 `127.0.0.1`，不要通过端口转发或反向代理暴露到其他设备
