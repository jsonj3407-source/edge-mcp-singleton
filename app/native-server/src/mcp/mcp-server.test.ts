import { describe, expect, test, jest } from '@jest/globals';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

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

  test('exposes identity and usage instructions during MCP initialization', async () => {
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const server = createMcpServer();
    const client = new Client(
      { name: 'metadata-test-client', version: '1.0.0' },
      { capabilities: {} },
    );

    try {
      await server.connect(serverTransport);
      await client.connect(clientTransport);

      expect(client.getServerVersion()?.name).toBe('edge-mcp-bridge');
      expect(client.getInstructions()).toContain('get_windows_and_tabs');
    } finally {
      await client.close();
      await server.close();
    }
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
