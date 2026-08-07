import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const extensionRoot = path.resolve(__dirname, '..');
const workspaceRoot = path.resolve(extensionRoot, '..', '..');
const nativeRoot = path.join(workspaceRoot, 'app', 'native-server');
const sharedRoot = path.join(workspaceRoot, 'packages', 'shared');

function read(filePath: string): string {
  return fs.readFileSync(filePath, 'utf8');
}

function sourceFiles(root: string): string[] {
  const files: string[] = [];

  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const entryPath = path.join(root, entry.name);
    if (entry.isDirectory()) {
      files.push(...sourceFiles(entryPath));
    } else if (/\.(?:ts|vue)$/.test(entry.name)) {
      files.push(entryPath);
    }
  }

  return files;
}

describe('built-in Agent removal contract', () => {
  it('removes the bundled Agent runtime and its private API', () => {
    const nativeAgentRoot = path.join(nativeRoot, 'src', 'agent');
    const nativeAgentSources = fs.existsSync(nativeAgentRoot) ? sourceFiles(nativeAgentRoot) : [];
    expect(nativeAgentSources).toEqual([]);
    expect(fs.existsSync(path.join(nativeRoot, 'src', 'server', 'routes', 'agent.ts'))).toBe(false);

    const nativeSources = sourceFiles(path.join(nativeRoot, 'src'));
    for (const filePath of nativeSources) {
      expect(read(filePath)).not.toMatch(/(?:from\s+['"].*\/agent\/|\/agent\/)/);
    }
  });

  it('removes Agent-only production dependencies and shared types', () => {
    const nativePackage = JSON.parse(read(path.join(nativeRoot, 'package.json'))) as {
      dependencies: Record<string, string>;
    };
    for (const dependency of ['@anthropic-ai/claude-agent-sdk', 'better-sqlite3', 'drizzle-orm']) {
      expect(nativePackage.dependencies).not.toHaveProperty(dependency);
    }

    const extensionPackage = JSON.parse(read(path.join(extensionRoot, 'package.json'))) as {
      dependencies: Record<string, string>;
    };
    expect(extensionPackage.dependencies).not.toHaveProperty('markstream-vue');
    expect(fs.existsSync(path.join(sharedRoot, 'src', 'agent-types.ts'))).toBe(false);
    expect(read(path.join(sharedRoot, 'src', 'index.ts'))).not.toContain("'./agent-types'");
  });

  it('keeps the sidepanel but removes its Agent chat surface', () => {
    const sidepanelApp = read(path.join(extensionRoot, 'entrypoints', 'sidepanel', 'App.vue'));
    expect(sidepanelApp).not.toContain('AgentChat');
    expect(sidepanelApp).not.toContain('agent-chat');
    expect(sidepanelApp).toContain('WorkflowsView');
    expect(sidepanelApp).toContain('element-markers');

    expect(
      fs.existsSync(
        path.join(extensionRoot, 'entrypoints', 'sidepanel', 'components', 'AgentChat.vue'),
      ),
    ).toBe(false);
    expect(
      fs.existsSync(
        path.join(extensionRoot, 'entrypoints', 'background', 'quick-panel', 'agent-handler.ts'),
      ),
    ).toBe(false);
  });

  it('preserves element annotation and manual element selection', () => {
    expect(
      fs.existsSync(path.join(extensionRoot, 'entrypoints', 'element-picker.content.ts')),
    ).toBe(true);
    expect(
      fs.existsSync(path.join(extensionRoot, 'entrypoints', 'background', 'element-marker')),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(extensionRoot, 'entrypoints', 'sidepanel', 'components', 'workflows'),
      ),
    ).toBe(true);

    const elementPickerController = read(
      path.join(extensionRoot, 'shared', 'element-picker', 'controller.ts'),
    );
    expect(elementPickerController).not.toContain('quick-panel');
  });
});
