import { describe, expect, jest, test } from '@jest/globals';

import { ToolExecutionCoordinator } from './tool-execution-coordinator';

describe('ToolExecutionCoordinator', () => {
  test('runs tool calls from different MCP sessions in FIFO order', async () => {
    const coordinator = new ToolExecutionCoordinator();
    const events: string[] = [];
    let releaseFirst!: () => void;
    const firstBlocked = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });

    const first = coordinator.run(async () => {
      events.push('first:start');
      await firstBlocked;
      events.push('first:end');
      return 'first';
    });
    const secondOperation = jest.fn(async () => {
      events.push('second');
      return 'second';
    });
    const second = coordinator.run(secondOperation);

    await Promise.resolve();
    expect(secondOperation).not.toHaveBeenCalled();
    releaseFirst();

    await expect(Promise.all([first, second])).resolves.toEqual(['first', 'second']);
    expect(events).toEqual(['first:start', 'first:end', 'second']);
  });

  test('continues processing after a tool call fails', async () => {
    const coordinator = new ToolExecutionCoordinator();
    const failed = coordinator.run(async () => {
      throw new Error('tool failed');
    });
    const next = coordinator.run(async () => 'recovered');

    await expect(failed).rejects.toThrow('tool failed');
    await expect(next).resolves.toBe('recovered');
  });
});
