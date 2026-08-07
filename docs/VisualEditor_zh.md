## 让Claude Code/Codex也能使用的可视化编辑器

如何开启：`右键 > chrome mcp server > 切换网页编辑模式`
或者快捷键： `cmd/ctrl + shift + o`

### 交互式尺寸与排版调整

直接在画布上拖拽元素边缘调整宽、高及字体大小。改动只会应用到当前页面作为本地预览，不会修改源码文件，页面刷新后会恢复。

<div align="center">
  <a href="https://youtu.be/76_DsUU7aHs">
    <img src="https://img.youtube.com/vi/76_DsUU7aHs/maxresdefault.jpg" alt="Interactive Sizing & Layout Adjustment" style="width:100%; max-width:600px;">
  </a>
</div>

### 可视化属性面板

通过元素属性面板直接管理 CSS 属性。支持一键调整 Flex/Grid 布局、内外边距及样式细节。适合快速原型设计或 UI 微调，大幅减少 CSS 编写时间。

<div align="center">
  <a href="https://youtu.be/ADOzT7El2mI">
    <img src="https://img.youtube.com/vi/76_DsUU7aHs/maxresdefault.jpg" alt="Interactive Sizing & Layout Adjustment" style="width:100%; max-width:600px;">
  </a>
</div>

### 直接调试组件Vue/React组件的状态

支持实时查看和修改 React 及 Vue 组件的 props，无需离开当前视图，即可测试组件在不同状态下的渲染表现。

<div align="center">
  <a href="https://youtu.be/PaIxdpGcEEk">
    <img src="https://img.youtube.com/vi/76_DsUU7aHs/maxresdefault.jpg" alt="Interactive Sizing & Layout Adjustment" style="width:100%; max-width:600px;">
  </a>
</div>

### 人工选择元素

当外部 MCP 客户端请求一个或多个页面元素时，扩展会在页面中打开隔离的选择器。逐个选择并确认后，扩展会把元素定位信息和页面元数据返回给客户端。扩展本身不包含编程对话，也不会把选择结果直接写入源码。

<div align="center">
  <a href="https://youtu.be/dSkt5HaTU_s">
    <img src="https://img.youtube.com/vi/76_DsUU7aHs/maxresdefault.jpg" alt="Interactive Sizing & Layout Adjustment" style="width:100%; max-width:600px;">
  </a>
</div>
