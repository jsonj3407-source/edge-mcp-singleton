#!/usr/bin/env node
/**
 * MCP stdio server for Cursor/Claude: all MCP operations flow through the gateway.
 */
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ListPromptsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { gatewayRequest } from './ipc.mjs';

async function requestViaGateway(op, payload = {}) {
  const res = await gatewayRequest({ id: Date.now(), op, ...payload });
  if (!res.ok) {
    throw new Error(res.error ?? `gateway ${op} failed`);
  }
  return res.result;
}

export async function startStdioServer() {
  const server = new Server(
    { name: 'EdgeMcpSingletonShim', version: '1.0.0' },
    { capabilities: { tools: {}, resources: {}, prompts: {} } },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => requestViaGateway('listTools'));
  server.setRequestHandler(ListResourcesRequestSchema, async () =>
    requestViaGateway('listResources'),
  );
  server.setRequestHandler(ListPromptsRequestSchema, async () => requestViaGateway('listPrompts'));
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    try {
      return await requestViaGateway('callTool', { name, arguments: args ?? {} });
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error calling tool: ${error.message}` }],
        isError: true,
      };
    }
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
}
