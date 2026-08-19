import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const popupSource = readFileSync(
  resolve(import.meta.dirname, '..', 'entrypoints', 'popup', 'App.vue'),
  'utf8',
);

describe('popup MCP configuration contract', () => {
  it('generates an importable Edge MCP Bridge stdio configuration', () => {
    const configFactory = popupSource.match(
      /const mcpConfigJson = computed\(\(\) => \{[\s\S]*?return JSON\.stringify\(config, null, 2\);\s*}\);/,
    )?.[0];

    expect(configFactory).toBeDefined();
    expect(configFactory).toContain("'edge-mcp-bridge'");
    expect(configFactory).toContain("command: 'edge-mcp-stdio'");
    expect(configFactory).toContain('args: []');
    expect(configFactory).toContain('EDGE_MCP_HTTP_URL');
    expect(configFactory).not.toContain("'streamable-mcp-server'");
    expect(configFactory).not.toContain("type: 'streamable-http'");
    expect(configFactory).toContain('`http://127.0.0.1:${port}/mcp`');
  });
});
