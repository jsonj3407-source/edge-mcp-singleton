export type McpCommandPlatform = 'windows' | 'posix';

export function detectMcpCommandPlatform(userAgent: string): McpCommandPlatform {
  return /Windows/i.test(userAgent) ? 'windows' : 'posix';
}

export function createMcpConfigJson(port: number, platform: McpCommandPlatform): string {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('MCP port must be an integer between 1 and 65535');
  }

  const isWindows = platform === 'windows';
  return JSON.stringify(
    {
      mcpServers: {
        'edge-mcp-bridge': {
          command: isWindows ? 'cmd.exe' : 'edge-mcp-stdio',
          args: isWindows ? ['/d', '/s', '/c', 'edge-mcp-stdio'] : [],
          env: {
            EDGE_MCP_HTTP_URL: `http://127.0.0.1:${port}/mcp`,
          },
        },
      },
    },
    null,
    2,
  );
}
