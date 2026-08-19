import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { setupTools } from './register-tools';
import { MCP_SERVER_INFO, MCP_SERVER_INSTRUCTIONS } from './metadata';

export const createMcpServer = () => {
  const server = new Server(MCP_SERVER_INFO, {
    capabilities: {
      tools: {},
    },
    instructions: MCP_SERVER_INSTRUCTIONS,
  });

  setupTools(server);
  return server;
};
