import { expect, it, vi } from 'vitest';
import { watchUpdates } from './updates';

function page(controlled: boolean) {
  const update = vi.fn(async () => {});
  const sw = Object.assign(new EventTarget(), {
    controller: controlled ? {} : null,
    getRegistration: async () => ({ update }),
  });
  const querySelector = vi.fn((): unknown => null);
  const doc = Object.assign(new EventTarget(), {
    visibilityState: 'visible',
    querySelector,
  });
  const onReady = vi.fn();
  const reload = vi.fn();
  const stop = watchUpdates(onReady, sw, doc, reload);
  const turn = (state: 'visible' | 'hidden') => {
    doc.visibilityState = state;
    doc.dispatchEvent(new Event('visibilitychange'));
  };
  const takeover = () => sw.dispatchEvent(new Event('controllerchange'));
  return { onReady, stop, takeover, update, turn, reload, querySelector };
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

it('asks for a new version when the page goes out of sight and comes back, and stops when told', async () => {
  const { update, stop, takeover, onReady, turn } = page(true);
  turn('hidden');
  await vi.waitFor(() => expect(update).toHaveBeenCalledTimes(1));
  turn('visible');
  await vi.waitFor(() => expect(update).toHaveBeenCalledTimes(2));
  stop();
  turn('hidden');
  takeover();
  await Promise.resolve();
  expect(update).toHaveBeenCalledTimes(2);
  expect(onReady).not.toHaveBeenCalled();
});

it('a hidden page goes over to the new version itself, a visible one when it is hidden', () => {
  const hidden = page(true);
  hidden.turn('hidden');
  expect(hidden.reload).not.toHaveBeenCalled();
  hidden.takeover();
  expect(hidden.reload).toHaveBeenCalledTimes(1);

  const visible = page(true);
  visible.takeover();
  visible.turn('visible');
  expect(visible.reload).not.toHaveBeenCalled();
  visible.turn('hidden');
  expect(visible.reload).toHaveBeenCalledTimes(1);
});

it('a hidden page with something open or being typed waits for the next time', () => {
  const { takeover, turn, reload, querySelector } = page(true);
  querySelector.mockReturnValue({});
  takeover();
  turn('hidden');
  expect(reload).not.toHaveBeenCalled();
  querySelector.mockReturnValue(null);
  turn('visible');
  turn('hidden');
  expect(reload).toHaveBeenCalledTimes(1);
});

it('without service workers does nothing', () => {
  expect(() =>
    watchUpdates(() => {}, null, new EventTarget() as Document)(),
  ).not.toThrow();
});
