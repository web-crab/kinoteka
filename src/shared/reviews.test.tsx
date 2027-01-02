import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import fixture from '../backend/fixtures/catalog.json';
import { renderApp } from '../test/renderApp';
import { fix } from './domain/catalog';

// IndexedDB, какой её видит idb-keyval: переживает «перезагрузку» сайта.
const idb = vi.hoisted(() => ({ data: new Map<string, unknown>() }));
vi.mock('idb-keyval', () => {
  const id = (key: IDBValidKey) => JSON.stringify(key);
  return {
    get: async (key: IDBValidKey) => structuredClone(idb.data.get(id(key))),
    set: async (key: IDBValidKey, value: unknown) =>
      void idb.data.set(id(key), structuredClone(value)),
    del: async (key: IDBValidKey) => void idb.data.delete(id(key)),
    delMany: async (keys: IDBValidKey[]) =>
      keys.forEach((key) => idb.data.delete(id(key))),
    keys: async () =>
      [...idb.data.keys()].map((key) => JSON.parse(key) as IDBValidKey),
  };
});

const DAY = 24 * 60 * 60 * 1000;
const later = (days: number) =>
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + days * DAY });

beforeEach(() => idb.data.clear());
afterEach(() => vi.useRealTimers());

const kept = () => [...idb.data.keys()].filter((key) => /reviews/.test(key));
const articles = () => screen.findAllByRole('article');

/** Сайт, открытый заново: в памяти пусто, на устройстве — что осталось от прошлого раза. */
async function start() {
  cleanup();
  const catalog = { ...fix(structuredClone(fixture)), kinopoisk: 'key' };
  const app = await renderApp({ path: '/movie/603', catalog, persist: true });
  const kinopoisk = app.backend.kinopoisk('key')!;
  return {
    ...app,
    find: vi.spyOn(kinopoisk, 'find'),
    reviews: vi.spyOn(kinopoisk, 'reviews'),
    press: async () =>
      app.user.click(await screen.findByRole('button', { name: 'Рецензии' })),
    async more() {
      const before = (await articles()).length;
      await app.user.click(screen.getByRole('button', { name: 'Ещё' }));
      await waitFor(async () =>
        expect((await articles()).length).toBeGreaterThan(before),
      );
    },
  };
}

it('reviews once read open from the device after a reload, the next pages too', async () => {
  const first = await start();
  await first.press();
  await first.more();
  const read = (await articles()).map((a) => a.textContent);

  const second = await start();
  await second.press();
  await second.more();
  expect((await articles()).map((a) => a.textContent)).toEqual(read);
  expect(second.find).not.toHaveBeenCalled();
  expect(second.reviews).not.toHaveBeenCalled();
  // Страницы, которой на устройстве нет, просят как обычно, не ища фильм заново.
  await second.more();
  expect(second.find).not.toHaveBeenCalled();
  expect(second.reviews.mock.calls).toEqual([[1, 3]]);
});

it('a month later they are asked again, and the old copy goes', async () => {
  const first = await start();
  await first.press();
  await first.more();
  const [old] = kept();

  later(31);
  const second = await start();
  await second.press();
  // И вторая страница новая: старая от другого порядка, рецензии повторялись бы.
  await second.more();
  expect(second.reviews.mock.calls.map(([, page]) => page)).toEqual([1, 2]);
  expect(kept()).toHaveLength(1);
  expect(kept()).not.toContain(old);
});

it('no reviews yet is not kept: next time they may be there', async () => {
  const first = await start();
  first.reviews.mockResolvedValue({ total: 0, totalPages: 0, items: [] });
  await first.press();
  await within(await screen.findByRole('dialog')).findByText(/пока не писали/);
  expect(kept()).toEqual([]);
});

it('signing out takes them off the device', async () => {
  const app = await start();
  await app.press();
  await articles();
  expect(kept()).toHaveLength(1);
  act(() => app.services.config.set((c) => ({ ...c, tmdb: '', gh: '' })));
  await waitFor(() => expect(kept()).toEqual([]));
});
