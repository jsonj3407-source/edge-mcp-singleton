const packageVersion = require('../../package.json').version as string;

export const MCP_SERVER_INFO = Object.freeze({
  name: 'edge-mcp-bridge',
  version: packageVersion,
});

export const MCP_SERVER_INSTRUCTIONS =
  "Edge MCP Bridge controls the user's existing Chromium browser. Discover open tabs with get_windows_and_tabs, inspect a page with chrome_read_page before interacting, and use chrome_computer for clicks, typing, scrolling, and other page actions. Reuse tabId and windowId when a tool returns them. Keep browser operations in the background by default; do not activate tabs or focus browser windows unless the user explicitly asks to see or foreground the operation. Browser tools can navigate pages and change browser state.";
