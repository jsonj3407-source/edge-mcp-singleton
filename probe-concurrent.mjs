#!/usr/bin/env node
import { gatewayRequest } from './ipc.mjs';

const N = 5;
const results = await Promise.all(
  Array.from({ length: N }, (_, i) =>
    gatewayRequest({ id: i, op: 'callTool', name: 'get_windows_and_tabs', arguments: {} }),
  ),
);
const failed = results.filter((r) => !r.ok);
console.log(`concurrent ${N}: ok=${results.length - failed.length} fail=${failed.length}`);
if (failed.length) {
  console.error(failed.map((f) => f.error));
  process.exit(1);
}
console.log('CONCURRENT_OK');
