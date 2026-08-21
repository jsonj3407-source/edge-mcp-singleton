import { MCP_SERVER_INFO, MCP_SERVER_INSTRUCTIONS } from './metadata';
import { resolveMcpHttpUrl } from './stdio-http-url';

const packageVersion = require('../../package.json').version as string;

describe('MCP server metadata contract', () => {
  it('identifies the owned browser bridge and explains how agents should use it', () => {
    expect(MCP_SERVER_INFO.name).toBe('edge-mcp-bridge');
    expect(MCP_SERVER_INFO.version).toBe(packageVersion);
    expect(MCP_SERVER_INSTRUCTIONS).toContain('browser');
    expect(MCP_SERVER_INSTRUCTIONS).toContain('get_windows_and_tabs');
    expect(MCP_SERVER_INSTRUCTIONS).toContain('activates and remembers the target tab by default');
    expect(MCP_SERVER_INSTRUCTIONS).toContain('even across browser windows');
    expect(MCP_SERVER_INSTRUCTIONS).toContain('does not focus the browser window');
    expect(MCP_SERVER_INSTRUCTIONS).toContain('Reuse the returned tabId');
    expect(MCP_SERVER_INSTRUCTIONS).toContain('pageIdentityStatus=navigation-pending');
  });

  it('lets imported stdio configurations select the active HTTP endpoint', () => {
    expect(resolveMcpHttpUrl('http://127.0.0.1:12306/mcp')).toBe('http://127.0.0.1:12306/mcp');
    expect(resolveMcpHttpUrl('http://127.0.0.1:12306/mcp', 'http://localhost:23456/mcp')).toBe(
      'http://localhost:23456/mcp',
    );
  });

  it('rejects malformed and non-loopback HTTP endpoints', () => {
    expect(() => resolveMcpHttpUrl('not a URL')).toThrow('EDGE_MCP_HTTP_URL must be a valid URL');
    expect(() => resolveMcpHttpUrl('https://127.0.0.1:12306/mcp')).toThrow(
      'EDGE_MCP_HTTP_URL must use HTTP on a loopback host',
    );
    expect(() => resolveMcpHttpUrl('http://example.com:12306/mcp')).toThrow(
      'EDGE_MCP_HTTP_URL must use HTTP on a loopback host',
    );
  });
});
