describe('Jest NodeNext module resolution', () => {
  it('loads TypeScript source modules through their emitted .js specifiers', async () => {
    const module = await import('../mcp/tool-execution-coordinator.js');

    expect(module.ToolExecutionCoordinator).toBeDefined();
  });
});
