export class ToolExecutionCoordinator {
  private queue: Promise<void> = Promise.resolve();

  run<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.queue.then(operation);
    this.queue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }
}

export const toolExecutionCoordinator = new ToolExecutionCoordinator();
