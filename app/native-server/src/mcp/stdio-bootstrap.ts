import { execFile } from 'child_process';
import * as path from 'path';
import { promisify } from 'util';

interface CommandOptions {
  encoding: BufferEncoding;
  timeout: number;
  windowsHide: boolean;
}

type RunCommand = (
  executable: string,
  args: readonly string[],
  options: CommandOptions,
) => Promise<unknown>;

const execFileAsync = promisify(execFile);

const runCommand: RunCommand = async (executable, args, options) => {
  await execFileAsync(executable, [...args], options);
};

export async function ensureNativeHostRegistration({
  cliPath = path.resolve(__dirname, '..', 'cli.js'),
  nodeExecPath = process.execPath,
  runCommand: execute = runCommand,
}: {
  cliPath?: string;
  nodeExecPath?: string;
  runCommand?: RunCommand;
} = {}): Promise<void> {
  try {
    await execute(nodeExecPath, [cliPath, 'register', '--detect'], {
      encoding: 'utf8',
      timeout: 30_000,
      windowsHide: true,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Unable to initialize the browser Native Host: ${message}`);
  }
}
