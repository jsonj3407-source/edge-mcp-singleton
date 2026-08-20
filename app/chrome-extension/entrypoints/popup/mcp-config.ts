export type McpCommandPlatform = 'windows' | 'posix';

export function detectMcpCommandPlatform(userAgent: string): McpCommandPlatform {
  return /Windows/i.test(userAgent) ? 'windows' : 'posix';
}

export function createMcpConfigJson(
  port: number,
  platform: McpCommandPlatform,
  bridgeVersion: string,
): string {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('MCP port must be an integer between 1 and 65535');
  }
  const normalizedVersion = bridgeVersion.trim();
  if (!normalizedVersion) {
    throw new Error('Bridge version is required');
  }

  const isWindows = platform === 'windows';
  const npxArgs = ['--yes', '--package', `edge-mcp-bridge@${normalizedVersion}`, 'edge-mcp-stdio'];
  return JSON.stringify(
    {
      mcpServers: {
        'edge-mcp-bridge': {
          command: isWindows ? 'cmd.exe' : 'npx',
          args: isWindows ? ['/d', '/s', '/c', 'npx', ...npxArgs] : npxArgs,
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
