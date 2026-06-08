#!/usr/bin/env node
/**
 * MCP stdio server for Cursor/Claude: listTools local, callTool via singleton gateway IPC.
 */
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ListPromptsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { TOOL_SCHEMAS } from 'chrome-mcp-shared';
import { gatewayRequest } from './ipc.mjs';

async function callToolViaGateway(name, args) {
  const res = await gatewayRequest({ id: Date.now(), op: 'callTool', name, arguments: args ?? {} });
  if (!res.ok) {
    throw new Error(res.error ?? 'gateway callTool failed');
  }
  return res.result;
}

export async function startStdioServer() {
  const server = new Server(
    { name: 'EdgeMcpSingletonShim', version: '1.0.0' },
    { capabilities: { tools: {}, resources: {}, prompts: {} } },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOL_SCHEMAS }));
  server.setRequestHandler(ListResourcesRequestSchema, async () => ({ resources: [] }));
  server.setRequestHandler(ListPromptsRequestSchema, async () => ({ prompts: [] }));
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    try {
      return await callToolViaGateway(name, args);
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
