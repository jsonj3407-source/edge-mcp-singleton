import { describe, expect, test, jest } from '@jest/globals';

jest.mock('../native-messaging-host', () => ({
  __esModule: true,
  default: {
    sendRequestToExtensionAndWait: () => Promise.resolve({ status: 'success', items: [] }),
    sendMessage: () => {},
  },
}));

import { createMcpServer } from './mcp-server';

describe('createMcpServer', () => {
  test('returns a fresh server for every MCP session', () => {
    expect(createMcpServer()).not.toBe(createMcpServer());
  });

  test('keeps responses on the transport that received the request', async () => {
    const serverA = createMcpServer();
    const serverB = createMcpServer();
    const makeTransport = () => ({
      start: jest.fn(async () => {}),
      close: jest.fn(async () => {}),
      send: jest.fn(async () => {}),
      onmessage: undefined as ((message: unknown) => void) | undefined,
      onclose: undefined as (() => void) | undefined,
      onerror: undefined as ((error: Error) => void) | undefined,
    });
    const transportA = makeTransport();
    const transportB = makeTransport();

    await serverA.connect(transportA as never);
    await serverB.connect(transportB as never);
    transportA.onmessage?.({
      jsonrpc: '2.0',
      id: 'request-a',
      method: 'tools/list',
      params: {},
    });
    await new Promise((resolve) => setTimeout(resolve, 25));

    expect(transportA.send).toHaveBeenCalled();
    expect(transportB.send).not.toHaveBeenCalled();
  });
});
