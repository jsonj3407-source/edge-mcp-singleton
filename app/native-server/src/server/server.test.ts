import { describe, expect, test, afterAll, beforeAll } from '@jest/globals';
import supertest from 'supertest';
import Server from './index';
import { SERVER_CONFIG } from '../constant';

describe('服务器测试', () => {
  // 启动服务器测试实例
  beforeAll(async () => {
    await Server.getInstance().ready();
  });

  // 关闭服务器
  afterAll(async () => {
    await Server.stop();
  });

  test('GET /ping 应返回正确响应', async () => {
    const response = await supertest(Server.getInstance().server)
      .get('/ping')
      .expect(200)
      .expect('Content-Type', /json/);

    expect(response.body).toEqual({
      status: 'ok',
      message: 'pong',
    });
  });

  test('HTTP/MCP 服务固定监听 IPv4 回环地址', () => {
    expect(SERVER_CONFIG.HOST).toBe('127.0.0.1');
  });

  test('允许来自本机开发端口的浏览器请求', async () => {
    const origin = 'http://127.0.0.1:5173';
    const response = await supertest(Server.getInstance().server)
      .get('/ping')
      .set('Origin', origin)
      .expect(200);

    expect(response.headers['access-control-allow-origin']).toBe(origin);
  });

  test('拒绝主机名前缀伪装成本机的跨域请求', async () => {
    const response = await supertest(Server.getInstance().server)
      .get('/ping')
      .set('Origin', 'http://127.0.0.1.evil.example')
      .expect(200);

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
