import net from 'net';
import { GATEWAY_IPC_PORT } from './config.mjs';

/** 向网关发一条请求并等待单行 JSON 响应 */
export function gatewayRequest(payload, { port = GATEWAY_IPC_PORT, timeoutMs = 130000 } = {}) {
  return new Promise((resolve, reject) => {
    const socket = net.connect(port, '127.0.0.1');
    let buf = '';
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error(`gateway IPC timeout (${timeoutMs}ms)`));
    }, timeoutMs);

    socket.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });

    socket.on('data', (chunk) => {
      buf += chunk.toString();
      const idx = buf.indexOf('\n');
      if (idx === -1) return;
      clearTimeout(timer);
      socket.end();
      try {
        resolve(JSON.parse(buf.slice(0, idx)));
      } catch (e) {
        reject(new Error(`gateway IPC parse error: ${e.message}`));
      }
    });

    socket.write(`${JSON.stringify(payload)}\n`);
  });
}

/** 探测网关 IPC 是否已监听 */
export function isGatewayListening(port = GATEWAY_IPC_PORT) {
  return new Promise((resolve) => {
    const socket = net.connect(port, '127.0.0.1');
    socket.once('connect', () => {
      socket.end();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
  });
}
