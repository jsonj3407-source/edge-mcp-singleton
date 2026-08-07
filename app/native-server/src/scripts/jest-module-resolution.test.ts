describe('Jest NodeNext module resolution', () => {
  it('loads TypeScript source modules through their emitted .js specifiers', async () => {
    const module = await import('../agent/tool-bridge.js');

    expect(module.AgentToolBridge).toBeDefined();
  });
});
