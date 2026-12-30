import { expect, it, vi } from 'vitest';
import { watchUpdates } from './updates';

function page(controlled: boolean) {
  const update = vi.fn(async () => {});
  const sw = Object.assign(new EventTarget(), {
    controller: controlled ? {} : null,
    getRegistration: async () => ({ update }),
  });
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  const onReady = vi.fn();
  const stop = watchUpdates(onReady, sw, doc);
  const takeover = () => sw.dispatchEvent(new Event('controllerchange'));
  return { sw, doc, onReady, stop, takeover, update };
}

it('a new worker taking the page over is a new version', () => {
  const { onReady, takeover } = page(true);
  takeover();
  expect(onReady).toHaveBeenCalledTimes(1);
});

it('the first worker of a first visit is not: the second one is', () => {
  const { onReady, takeover } = page(false);
  takeover();
  expect(onReady).not.toHaveBeenCalled();
  takeover();
  expect(onReady).toHaveBeenCalledTimes(1);
});

it('asks for a new version when the page comes back in sight, and stops when told', async () => {
  const { doc, update, stop, takeover, onReady } = page(true);
  doc.dispatchEvent(new Event('visibilitychange'));
  await vi.waitFor(() => expect(update).toHaveBeenCalledTimes(1));
  doc.visibilityState = 'hidden';
  doc.dispatchEvent(new Event('visibilitychange'));
  stop();
  doc.visibilityState = 'visible';
  doc.dispatchEvent(new Event('visibilitychange'));
  takeover();
  await Promise.resolve();
  expect(update).toHaveBeenCalledTimes(1);
  expect(onReady).not.toHaveBeenCalled();
});

it('without service workers does nothing', () => {
  expect(() =>
    watchUpdates(() => {}, null, new EventTarget() as Document)(),
  ).not.toThrow();
});
