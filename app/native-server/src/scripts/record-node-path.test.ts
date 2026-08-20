import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { writeNodePathForInstall } from './record-node-path';

describe('npm install Node path recording', () => {
  let testRoot: string;

  beforeEach(() => {
    testRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'edge-mcp-node-path-'));
  });

  afterEach(() => {
    fs.rmSync(testRoot, { recursive: true, force: true });
  });

  it('records the absolute Node 20+ executable used by npm', () => {
    const nodeExecPath = path.join(testRoot, 'node.exe');
    fs.writeFileSync(nodeExecPath, 'test executable');

    const outputPath = writeNodePathForInstall(testRoot, nodeExecPath, '22.2.0');

    expect(outputPath).toBe(path.join(testRoot, 'node_path.txt'));
    expect(fs.readFileSync(outputPath, 'utf8')).toBe(nodeExecPath);
  });

  it('rejects unsupported Node versions without writing a path file', () => {
    const nodeExecPath = path.join(testRoot, 'node.exe');
    fs.writeFileSync(nodeExecPath, 'test executable');

    expect(() => writeNodePathForInstall(testRoot, nodeExecPath, '18.18.2')).toThrow(
      'Node.js 20 or newer is required',
    );
    expect(fs.existsSync(path.join(testRoot, 'node_path.txt'))).toBe(false);
  });

  it('rejects a missing or relative Node executable', () => {
    expect(() => writeNodePathForInstall(testRoot, 'node.exe', '22.2.0')).toThrow('absolute path');
    expect(() =>
      writeNodePathForInstall(testRoot, path.join(testRoot, 'missing-node.exe'), '22.2.0'),
    ).toThrow('does not exist');
  });
});
