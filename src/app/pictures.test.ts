// @vitest-environment jsdom
import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { picturesReady } from './pictures';
import type { Services } from './services';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

/** Картинка с левым краем `left`, которая ещё грузится; `load` — загрузилась. */
function picture(left: number) {
  const img = new Image();
  img.getBoundingClientRect = () => new DOMRect(left, 0, 800, 400);
  let complete = false;
  let load = () => {};
  const loaded = new Promise<void>((done) => {
    load = () => {
      complete = true;
      done();
    };
  });
  Object.defineProperty(img, 'complete', { get: () => complete });
  img.decode = () => loaded;
  return { img, load };
}

// Следующий слайд карусели начинается у её правого края, а экран — на ширину полей дальше:
// кадр, которого не видно, считался картинкой на экране, и загрузка ждала его.
it('waits for the picture in sight, not for the one on an inert slide', async () => {
  const shown = picture(0);
  const next = picture(innerWidth - 24);
  const slide = document.createElement('div');
  slide.toggleAttribute('inert', true);
  slide.append(next.img);
  document.body.append(shown.img, slide);

  let ready = false;
  const services = {
    queryClient: new QueryClient(),
    restored: Promise.resolve(),
  } as Services;
  void picturesReady(services).then(() => (ready = true));
  // Несколько кадров; до срока, после которого загрузка уходит и без картинок, далеко.
  await vi.advanceTimersByTimeAsync(200);
  expect(ready).toBe(false);
  shown.load();
  await vi.advanceTimersByTimeAsync(200);
  expect(ready).toBe(true);
});
