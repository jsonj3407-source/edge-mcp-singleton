import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const extensionRoot = resolve(import.meta.dirname, '..');
const repositoryRoot = resolve(extensionRoot, '..', '..');

const removedPaths = [
  'entrypoints/background/semantic-similarity.ts',
  'entrypoints/background/tools/browser/vector-search.ts',
  'utils/content-indexer.ts',
  'utils/model-cache-manager.ts',
  'utils/semantic-similarity-engine.ts',
  'utils/simd-math-engine.ts',
  'utils/text-chunker.ts',
  'utils/vector-database.ts',
  'workers/similarity.worker.js',
  'workers/simd_math.js',
  'workers/simd_math_bg.wasm',
  'workers/ort-wasm-simd-threaded.jsep.mjs',
  'workers/ort-wasm-simd-threaded.jsep.wasm',
  'workers/ort-wasm-simd-threaded.mjs',
  'workers/ort-wasm-simd-threaded.wasm',
  'public/libs/ort.min.js',
];

describe('mainline semantic-search boundary', () => {
  it.each(removedPaths)('does not ship %s', (relativePath) => {
    expect(existsSync(resolve(extensionRoot, relativePath))).toBe(false);
  });

  it('does not install semantic-search-only dependencies', () => {
    const manifest = JSON.parse(readFileSync(resolve(extensionRoot, 'package.json'), 'utf8')) as {
      dependencies?: Record<string, string>;
    };

    expect(manifest.dependencies).not.toHaveProperty('@xenova/transformers');
    expect(manifest.dependencies).not.toHaveProperty('hnswlib-wasm-static');
  });

  it('does not expose the dormant semantic-search MCP tool', () => {
    const toolsSource = readFileSync(
      resolve(repositoryRoot, 'packages/shared/src/tools.ts'),
      'utf8',
    );

    expect(toolsSource).not.toContain('search_tabs_content');
  });

  it('does not retain the standalone SIMD workspace package', () => {
    expect(existsSync(resolve(repositoryRoot, 'packages/wasm-simd/package.json'))).toBe(false);
  });
});
