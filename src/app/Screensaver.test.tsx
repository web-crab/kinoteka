import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import fixture from '../backend/fixtures/catalog.json';
import { fix } from '../shared/domain/catalog';
import type { Catalog } from '../shared/domain/types';
import { renderApp, TEST_CFG } from '../test/renderApp';
import { IDLE } from './Screensaver';

afterEach(() => {
  // Полсекунды после ввода, который закрыл заставку, его остаток никому не достаётся.
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const saver = () => screen.queryByRole('dialog', { name: 'Заставка' });

/** Компьютер или телевизор: заставка только у них. */
function wide(matches = true) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList,
  );
}

/** Фикстура с другими списками: кадры есть у «Матрицы» и «Игры престолов». */
function catalogWith(change: (c: Catalog) => void): Catalog {
  const c = fix(structuredClone(fixture));
  change(c);
  return c;
}
const matrixLater = () =>
  catalogWith((c) => {
    for (const i of c.items)
      i.status = i.id === 'movie:603' ? 'later' : 'watched';
  });

/** Сайт после `IDLE` без ввода. */
async function idleApp(
  catalog: Catalog,
  path = '/watched',
  // Чего ждать на открытой странице.
  shown = /^Во все тяжкие/,
) {
  // Таймер паузы пускает сам сайт: подменить таймеры надо до него.
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout'],
    shouldAdvanceTime: true,
  });
  const app = await renderApp({ catalog, path, images: 'cdn' });
  await screen.findAllByRole(path === '/watched' ? 'link' : 'heading', {
    name: shown,
  });
  const asked = vi.spyOn(app.backend.tmdb(TEST_CFG)!, 'details');
  act(() => void vi.advanceTimersByTime(IDLE));
  return { ...app, asked };
}

/**
 * Двигает таймеры и ответы кадров, пока не выполнится `check`. Срок самого waitFor — тоже
 * таймер, который здесь двигают, поэтому он длинный.
 */
const eventually = (check: () => void) =>
  waitFor(
    () => {
      act(() => void vi.advanceTimersByTime(1000));
      check();
    },
    { timeout: 600_000 },
  );

it('a key closes it and goes no further: the focus and the history are as they were', async () => {
  wide();
  const { router } = await idleApp(matrixLater());
  const card = screen.getByRole('link', { name: /^Бойцовский клуб/ });
  act(() => card.focus());
  const reached = vi.fn();
  card.addEventListener('keydown', reached);
  document.addEventListener('keydown', reached);
  await eventually(() => expect(saver()).toBeVisible());
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
  expect(saver()).toBeNull();
  expect(reached).not.toHaveBeenCalled();
  expect(card).toHaveFocus();
  expect(router.state.location.pathname).toBe('/watched');
  expect(router.history.length).toBe(1);
});

it('OK opens the window of the title on screen, a step over the catalog', async () => {
  wide();
  const { router } = await idleApp(matrixLater());
  await eventually(() => expect(saver()).toBeVisible());
  fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
  expect(saver()).toBeNull();
  await waitFor(() =>
    expect(router.state.location.pathname).toBe('/movie/603'),
  );
  expect(router.history.length).toBe(2);
});

it('OK on a frame of the title already open adds no step', async () => {
  wide();
  const { router } = await idleApp(matrixLater(), '/movie/603', /Матрица/);
  await eventually(() => expect(saver()).toBeVisible());
  fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
  expect(saver()).toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(router.history.length).toBe(1);
});

it('a click on the title opens its window', async () => {
  wide();
  const { router } = await idleApp(matrixLater());
  await eventually(() => expect(saver()).toBeVisible());
  const title = within(saver()!).getByRole('button', { name: /Матрица/ });
  fireEvent.pointerDown(title);
  expect(saver()).toBeVisible();
  fireEvent.click(title);
  expect(saver()).toBeNull();
  await waitFor(() =>
    expect(router.state.location.pathname).toBe('/movie/603'),
  );
});

// Открытых последними диск хранит двадцать: заставка за четыре минуты вытесняла их своими.
it('a title it shows does not count as opened', async () => {
  wide();
  const { services } = await idleApp(matrixLater());
  await eventually(() => expect(saver()).toBeVisible());
  const query = services.queryClient
    .getQueryCache()
    .find({ queryKey: ['tmdb', 'title', 'movie', 603] });
  expect(query?.state.data).toBeDefined();
  expect(query?.getObserversCount()).toBe(0);
});

// w1920 нет в документации TMDB. Пропади он — кадр не проступил бы, и заставка осталась чёрной.
it('a frame lost in w1920 comes as the original', async () => {
  wide();
  await idleApp(matrixLater());
  await eventually(() => expect(saver()).toBeVisible());
  const img = () => saver()!.querySelector('img');
  expect(img()?.srcset).toContain('/w1920/');
  fireEvent.error(img()!);
  expect(img()).not.toHaveAttribute('srcset');
  expect(img()?.src).toContain('/original/');
});

it('without frames it never covers the screen', async () => {
  wide();
  const { asked } = await idleApp(
    catalogWith((c) => {
      c.items = c.items.filter((i) => i.id !== 'movie:603');
    }),
  );
  await eventually(() => expect(asked.mock.calls.length).toBe(3));
  act(() => void vi.advanceTimersByTime(60_000));
  expect(saver()).toBeNull();
  // Заставка сдалась: больше ни о чём не спрашивает.
  expect(asked.mock.calls.length).toBe(3);
});

it('stays away from an open trailer: the player keeps its input to itself', async () => {
  wide();
  await idleApp(matrixLater(), '/movie/603/trailer', /Матрица/);
  act(() => void vi.advanceTimersByTime(IDLE));
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(saver()).toBeNull();
});
