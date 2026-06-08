#!/usr/bin/env node
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [path.join(__dirname, 'launcher.mjs')],
});
const client = new Client({ name: 'probe-stdio', version: '1.0.0' }, { capabilities: {} });

try {
  await client.connect(transport);
  const tools = await client.listTools();
  console.log('stdio tools:', tools.tools.length);
  const res = await client.callTool({ name: 'get_windows_and_tabs', arguments: {} });
  console.log('stdio call:', JSON.stringify(res).slice(0, 400));
  await client.close();
  console.log('STDIO_PROBE_OK');
} catch (e) {
  console.error('STDIO_PROBE_FAIL', e.message);
  process.exit(1);
}
