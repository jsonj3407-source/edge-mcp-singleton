#!/usr/bin/env node
import {
  BRIDGE_PACKAGE_NAME,
  isMultiSessionBridge,
  readBridgePackage,
  resolveBridgeRoot,
} from './lib/bridge.mjs';

const bridgeRoot = resolveBridgeRoot();
if (!bridgeRoot) {
  console.error(`[verify-bridge] ${BRIDGE_PACKAGE_NAME} not found or not registered`);
  process.exit(1);
}

const bridgePackage = readBridgePackage(bridgeRoot);
if (!isMultiSessionBridge(bridgeRoot)) {
  console.error(
    `[verify-bridge] ${bridgePackage.name}@${bridgePackage.version} does not contain the owned multi-session factory`,
  );
  console.error('[verify-bridge] reinstall: npm install -g edge-mcp-bridge@1.0.29');
  process.exit(1);
}

console.log(
  `[verify-bridge] OK ${bridgePackage.name}@${bridgePackage.version} has built-in multi-session support`,
);
console.log(`[verify-bridge] root ${bridgeRoot}`);
