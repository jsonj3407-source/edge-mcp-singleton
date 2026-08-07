import assert from 'node:assert/strict';
import test from 'node:test';

import { isOwnedListenerCommand } from '../scripts/lib/bridge.mjs';

test('accepts only the owned Native Host on port 12306', () => {
  assert.equal(
    isOwnedListenerCommand(
      '"C:\\Program Files\\nodejs\\node.exe" "D:\\Node\\node_global\\node_modules\\edge-mcp-bridge\\dist\\native-messaging-host.js"',
      12306,
    ),
    true,
  );
  assert.equal(
    isOwnedListenerCommand(
      '/usr/bin/node /usr/local/lib/node_modules/edge-mcp-bridge/dist/native-messaging-host.js',
      12306,
    ),
    true,
  );
  assert.equal(isOwnedListenerCommand('node C:\\work\\unrelated-server.js', 12306), false);
  assert.equal(isOwnedListenerCommand('node fake-edge-mcp-bridge.js', 12306), false);
});

test('accepts only the middleware gateway on port 12308', () => {
  assert.equal(
    isOwnedListenerCommand('node E:\\edge-mcp-singleton\\middleware\\gateway.mjs', 12308),
    true,
  );
  assert.equal(isOwnedListenerCommand('/usr/bin/edge-mcp-gateway', 12308), true);
  assert.equal(isOwnedListenerCommand('node C:\\work\\unrelated-server.js', 12308), false);
});

test('rejects empty commands and unsupported ports', () => {
  assert.equal(isOwnedListenerCommand('', 12306), false);
  assert.equal(isOwnedListenerCommand('edge-mcp-bridge', 9999), false);
});
