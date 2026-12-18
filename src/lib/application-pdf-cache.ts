/**
 * One rendered PDF per content stamp, shared by later downloads in this process.
 * A failed render is not stored. Callers must copy the buffer into the response.
 * Renders run one at a time so two documents do not overlap.
 */

const buffers = new Map<string, Buffer>();
const pending = new Map<string, Promise<Buffer>>();
let renderQueue: Promise<void> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = renderQueue.then(task, task);
  renderQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function getCachedPdfBuffer(stamp: string, render: () => Promise<Buffer>): Promise<Buffer> {
  const cached = buffers.get(stamp);
  if (cached) return Promise.resolve(cached);

  const existing = pending.get(stamp);
  if (existing) return existing;

  const job = enqueue(render).then((buffer) => {
    buffers.set(stamp, buffer);
    return buffer;
  });

  pending.set(stamp, job);
  // Swallow this branch. The caller handles the rejection. A failed render is not stored.
  void job.then(
    () => {
      if (pending.get(stamp) === job) pending.delete(stamp);
    },
    () => {
      if (pending.get(stamp) === job) pending.delete(stamp);
    },
  );

  return job;
}
