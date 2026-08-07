import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const popupSource = readFileSync(
  resolve(import.meta.dirname, '..', 'entrypoints', 'popup', 'App.vue'),
  'utf8',
);

describe('popup workflow entry contract', () => {
  it('presents workflow management as an available entry', () => {
    const workflowEntry = popupSource.match(
      /<button[^>]*@click="openWorkflowSidepanel"[\s\S]*?<\/button>/,
    )?.[0];

    expect(workflowEntry).toBeDefined();
    expect(workflowEntry).not.toContain('entry-item-coming-soon');
    expect(workflowEntry).not.toContain('Coming Soon');
  });

  it('opens the workflows sidepanel through the shared popup helper', () => {
    const workflowHandler = popupSource.match(
      /function openWorkflowSidepanel\(\)\s*{[\s\S]*?\n}/,
    )?.[0];

    expect(workflowHandler).toBeDefined();
    expect(workflowHandler).toContain("openSidepanelAndClose('workflows')");
    expect(workflowHandler).not.toContain('showComingSoonToast');
  });

  it('uses the owned product name in the footer', () => {
    expect(popupSource).toContain('<p class="footer-text">Edge MCP Bridge</p>');
    expect(popupSource).not.toContain('chrome mcp server for ai');
  });
});
