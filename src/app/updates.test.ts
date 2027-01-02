// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { watchUpdates } from './updates';

function page(controlled: boolean, unsaved = () => false) {
  const update = vi.fn(async () => {});
  const sw = Object.assign(new EventTarget(), {
    controller: controlled ? {} : null,
    getRegistration: async () => ({ update }),
  });
  const doc = Object.assign(new EventTarget(), {
    visibilityState: 'visible',
    querySelector: (selector: string) => document.querySelector(selector),
  });
  const onReady = vi.fn();
  const reload = vi.fn();
  const stop = watchUpdates(onReady, unsaved, sw, doc, reload);
  const turn = (state: 'visible' | 'hidden') => {
    doc.visibilityState = state;
    doc.dispatchEvent(new Event('visibilitychange'));
  };
  const takeover = () => sw.dispatchEvent(new Event('controllerchange'));
  return { onReady, stop, takeover, update, turn, reload };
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

// Поле в фокусе — второе, пустое: первый ключ уже вписали и ушли в другую вкладку за вторым.
it.each([
  ['an open layer', '<dialog open></dialog>'],
  ['a key typed in, the next field in focus', '<input value="key"><input>'],
  ['a tag being named', '<input placeholder="Новый тег" value="Нуар">'],
])('a hidden page with %s waits for the next time', (_, html) => {
  document.body.innerHTML = html;
  const { takeover, turn, reload } = page(true);
  takeover();
  turn('hidden');
  expect(reload).not.toHaveBeenCalled();
  document.body.innerHTML =
    '<input type="search" placeholder="Поиск" value="дюна"><input placeholder="Пароль"><input hidden value="kinoteka"><dialog open aria-label="Заставка"></dialog>';
  turn('visible');
  turn('hidden');
  expect(reload).toHaveBeenCalledTimes(1);
});

it('a hidden page with a change still on its way to GitHub waits for the next time', () => {
  let unsaved = true;
  const { takeover, turn, reload } = page(true, () => unsaved);
  document.body.innerHTML = '';
  takeover();
  turn('hidden');
  expect(reload).not.toHaveBeenCalled();
  unsaved = false;
  turn('visible');
  turn('hidden');
  expect(reload).toHaveBeenCalledTimes(1);
});

it('without service workers does nothing', () => {
  expect(() =>
    watchUpdates(
      () => {},
      () => false,
      null,
      new EventTarget() as Document,
    )(),
  ).not.toThrow();
});
