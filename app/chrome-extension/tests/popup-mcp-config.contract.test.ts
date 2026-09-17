import { describe, expect, it } from 'vitest';
import { createMcpConfigJson, detectMcpCommandPlatform } from '../entrypoints/popup/mcp-config';

describe('popup MCP configuration contract', () => {
  it('generates a Windows stdio configuration that launches the npm shim', () => {
    const serializedConfig = createMcpConfigJson(12306, 'windows', '1.0.33');
    const config = JSON.parse(serializedConfig);

    expect(config.mcpServers['edge-mcp-bridge']).toEqual({
      command: 'cmd.exe',
      args: [
        '/d',
        '/s',
        '/c',
        'npx',
        '--yes',
        '--package',
        'edge-mcp-bridge@1.0.33',
        'edge-mcp-stdio',
      ],
      env: { EDGE_MCP_HTTP_URL: 'http://127.0.0.1:12306/mcp' },
    });
    expect(serializedConfig).not.toContain('streamable-http');
  });

  it('generates a POSIX stdio configuration with the active port', () => {
    const config = JSON.parse(createMcpConfigJson(23456, 'posix', '1.0.33'));

    expect(config.mcpServers['edge-mcp-bridge']).toEqual({
      command: 'npx',
      args: ['--yes', '--package', 'edge-mcp-bridge@1.0.33', 'edge-mcp-stdio'],
      env: { EDGE_MCP_HTTP_URL: 'http://127.0.0.1:23456/mcp' },
    });
  });

  it('detects Windows user agents and rejects invalid ports', () => {
    expect(detectMcpCommandPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('windows');
    expect(detectMcpCommandPlatform('Mozilla/5.0 (X11; Linux x86_64)')).toBe('posix');
    expect(() => createMcpConfigJson(0, 'windows', '1.0.33')).toThrow(/between 1 and 65535/);
    expect(() => createMcpConfigJson(65536, 'posix', '1.0.33')).toThrow(/between 1 and 65535/);
    expect(() => createMcpConfigJson(123.5, 'posix', '1.0.33')).toThrow(/integer/);
    expect(() => createMcpConfigJson(12306, 'windows', '')).toThrow(/version/i);
  });
});
