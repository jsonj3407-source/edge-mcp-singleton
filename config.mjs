/** Native Host HTTP 端点（mcp-chrome-bridge 默认） */
export const CHROME_MCP_HTTP_URL = process.env.EDGE_MCP_HTTP_URL ?? 'http://127.0.0.1:12306/mcp';
/** 本地 IPC 端口；仅 127.0.0.1，多 Cursor 会话经此排队 */
export const GATEWAY_IPC_PORT = Number(process.env.EDGE_MCP_GATEWAY_PORT ?? 12308);
export const CALL_TOOL_TIMEOUT_MS = 2 * 60 * 1000;
