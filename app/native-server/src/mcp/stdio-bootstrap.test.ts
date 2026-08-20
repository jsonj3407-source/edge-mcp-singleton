import { ensureNativeHostRegistration } from './stdio-bootstrap';

describe('stdio Native Host bootstrap', () => {
  it('runs user-level registration through a captured child process', async () => {
    const runCommand = jest.fn().mockResolvedValue(undefined);

    await ensureNativeHostRegistration({
      cliPath: 'C:\\npx-cache\\edge-mcp-bridge\\dist\\cli.js',
      nodeExecPath: 'C:\\Program Files\\nodejs\\node.exe',
      runCommand,
    });

    expect(runCommand).toHaveBeenCalledWith(
      'C:\\Program Files\\nodejs\\node.exe',
      ['C:\\npx-cache\\edge-mcp-bridge\\dist\\cli.js', 'register', '--detect'],
      expect.objectContaining({
        encoding: 'utf8',
        timeout: 30_000,
        windowsHide: true,
      }),
    );
  });
});
