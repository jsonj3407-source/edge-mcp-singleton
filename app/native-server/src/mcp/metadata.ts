const packageVersion = require('../../package.json').version as string;

export const MCP_SERVER_INFO = Object.freeze({
  name: 'edge-mcp-bridge',
  version: packageVersion,
});

export const MCP_SERVER_INSTRUCTIONS =
  "Edge MCP Bridge controls the user's existing Chromium browser. Discover open tabs with get_windows_and_tabs, inspect a page with chrome_read_page before interacting, and use chrome_computer for clicks, typing, scrolling, and other page actions. Navigation activates and remembers the target tab by default so the next tool stays on the same page, even across browser windows, but it does not focus the browser window. Reuse the returned tabId and windowId for every follow-up page operation, especially when background=true or multiple tabs are open. If a click reports pageIdentityStatus=navigation-pending, read the returned tabId again instead of trusting prior page identity. chrome_read_page only covers the visible viewport, so scroll and read again on long, lazy-loaded, or virtualized pages until the needed content is found or the page end is reached. Browser tools can navigate pages and change browser state.";
