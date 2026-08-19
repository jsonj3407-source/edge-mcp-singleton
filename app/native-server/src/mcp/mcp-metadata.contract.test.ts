import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('MCP server metadata contract', () => {
  it('identifies the owned browser bridge and explains how agents should use it', () => {
    const serverSource = readFileSync(resolve(__dirname, 'mcp-server.ts'), 'utf8');

    expect(serverSource).toContain("name: 'edge-mcp-bridge'");
    expect(serverSource).toMatch(/instructions:\s*MCP_SERVER_INSTRUCTIONS/);
    expect(serverSource).toContain('browser');
  });

  it('lets imported stdio configurations select the active HTTP endpoint', () => {
    const stdioSource = readFileSync(resolve(__dirname, 'mcp-server-stdio.ts'), 'utf8');

    expect(stdioSource).toContain('process.env.EDGE_MCP_HTTP_URL');
  });
});
