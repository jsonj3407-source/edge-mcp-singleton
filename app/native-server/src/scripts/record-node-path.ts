#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';

const MINIMUM_NODE_MAJOR = 20;

export function writeNodePathForInstall(
  distDir: string,
  nodeExecPath = process.execPath,
  nodeVersion = process.versions.node,
): string {
  const majorVersion = Number.parseInt(nodeVersion.split('.')[0] ?? '', 10);
  if (!Number.isInteger(majorVersion) || majorVersion < MINIMUM_NODE_MAJOR) {
    throw new Error(`Node.js 20 or newer is required; npm is using ${nodeVersion}`);
  }
  if (!path.isAbsolute(nodeExecPath)) {
    throw new Error('Node.js executable must use an absolute path');
  }
  if (!fs.existsSync(nodeExecPath)) {
    throw new Error(`Node.js executable does not exist: ${nodeExecPath}`);
  }

  fs.mkdirSync(distDir, { recursive: true });
  const outputPath = path.join(distDir, 'node_path.txt');
  const temporaryPath = `${outputPath}.${process.pid}.tmp`;

  try {
    fs.writeFileSync(temporaryPath, nodeExecPath, 'utf8');
    fs.renameSync(temporaryPath, outputPath);
  } finally {
    fs.rmSync(temporaryPath, { force: true });
  }

  return outputPath;
}

if (require.main === module) {
  try {
    const outputPath = writeNodePathForInstall(path.resolve(__dirname, '..'));
    console.log(`Recorded Native Host Node.js path: ${outputPath}`);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Failed to record Native Host Node.js path: ${message}`);
    process.exitCode = 1;
  }
}
