import { registerUserLevelHostWithNodePath } from './utils';

async function main(): Promise<void> {
  const registered = await registerUserLevelHostWithNodePath();
  if (!registered) {
    throw new Error('Native Messaging host registration failed');
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(
    `Development registration failed: ${message}. Set EDGE_MCP_EXTENSION_IDS to the current extension ID and retry.`,
  );
  process.exitCode = 1;
});
