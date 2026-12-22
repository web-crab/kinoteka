// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { watchIdle } from './watchIdle';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('fires after the pause, and again only after a new input and a new pause', () => {
  const onIdle = vi.fn();
  const stop = watchIdle(1000, onIdle);
  vi.advanceTimersByTime(999);
  expect(onIdle).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(onIdle).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(5000);
  expect(onIdle).toHaveBeenCalledTimes(1);
  window.dispatchEvent(new Event('pointermove'));
  vi.advanceTimersByTime(1000);
  expect(onIdle).toHaveBeenCalledTimes(2);
  stop();
});

it('any input starts the count over', () => {
  const onIdle = vi.fn();
  const stop = watchIdle(1000, onIdle);
  for (const type of ['keydown', 'pointerdown', 'wheel', 'touchstart']) {
    vi.advanceTimersByTime(900);
    document.body.dispatchEvent(new Event(type, { bubbles: true }));
  }
  expect(onIdle).not.toHaveBeenCalled();
  stop();
});

it('a hidden page is not idle; back in sight, the count starts over', () => {
  const onIdle = vi.fn();
  const stop = watchIdle(1000, onIdle);
  const state = vi
    .spyOn(document, 'visibilityState', 'get')
    .mockReturnValue('hidden');
  document.dispatchEvent(new Event('visibilitychange'));
  vi.advanceTimersByTime(5000);
  expect(onIdle).not.toHaveBeenCalled();
  state.mockReturnValue('visible');
  document.dispatchEvent(new Event('visibilitychange'));
  vi.advanceTimersByTime(999);
  expect(onIdle).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(onIdle).toHaveBeenCalledTimes(1);
  stop();
});

it('stopped, stays silent', () => {
  const onIdle = vi.fn();
  watchIdle(1000, onIdle)();
  vi.advanceTimersByTime(5000);
  window.dispatchEvent(new Event('keydown'));
  vi.advanceTimersByTime(5000);
  expect(onIdle).not.toHaveBeenCalled();
});
