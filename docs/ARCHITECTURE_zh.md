# Edge MCP Bridge 架构

本文描述主线分支实际发布的架构。

## 概述

Edge MCP Bridge 通过本机 Native Host 将 MCP 客户端连接到浏览器扩展。扩展直接操作用户
已有的浏览器环境，因此自动化工具可以继续使用现有登录状态和网站会话。

本地语义搜索、向量数据库和 SIMD 加速不随主线发布；该实验模块仅在独立开发分支维护。

## 组件

### Native Server（`app/native-server/`）

- 提供 MCP stdio 入口。
- 在 MCP 工具调用与 Chrome Native Messaging 之间转发请求。
- 校验请求并统一工具响应格式。
- 注册并诊断浏览器 Native Host 清单。

### Chrome 扩展（`app/chrome-extension/`）

- 通过 Chrome 扩展 API 执行浏览器工具。
- 读取页面并提供稳定的元素引用。
- 在自动定位不足时支持用户直接选取元素。
- 保存和管理可复用的元素标注。
- 执行可配置的受管 Tab 数量上限。
- 录制和回放浏览器工作流。
- 使用离屏页面完成 GIF 编码和长时间录制保活。

### 共享包（`packages/shared/`）

- 定义 MCP 工具 schema 和共享协议类型。
- 提供 Native Server 与扩展共同使用的契约。

## 请求流程

```mermaid
sequenceDiagram
    participant Client as MCP 客户端
    participant Host as Native Server
    participant Extension as Chrome 扩展
    participant Browser as Chrome APIs

    Client->>Host: 通过 stdio 发起 MCP 工具调用
    Host->>Extension: Native Messaging 请求
    Extension->>Browser: 执行浏览器操作
    Browser-->>Extension: 返回浏览器结果
    Extension-->>Host: 返回结构化工具响应
    Host-->>Client: 返回 MCP 结果
```

## 扩展工具

1. 在 `packages/shared/src/tools.ts` 中定义 schema。
2. 在 `entrypoints/background/tools/` 下实现扩展执行器。
3. 在相应的工具索引中注册执行器。
4. 添加针对性的契约测试和行为测试。

## 安全边界

- MCP 客户端负责审批与工具权限控制。
- Native Host 只接受本机已显式注册的浏览器扩展连接。
- 浏览器权限由扩展 manifest 声明。
- 外部输入在进入浏览器 API 或本地进程前必须完成校验。
