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
  // The half second after a closing input, when its release and click are eaten, ends.
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const saver = () => screen.queryByRole('dialog', { name: 'Заставка' });

/** A computer or a TV: the screensaver is theirs. */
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

/** The fixture with its lists changed: «Матрица» and «Игра престолов» have frames. */
function catalogWith(change: (c: Catalog) => void): Catalog {
  const c = fix(structuredClone(fixture));
  change(c);
  return c;
}
const matrixLater = () =>
  catalogWith((c) => {
    for (const i of c.items) i.status = i.id === 'movie:603' ? 'later' : 'watched';
  });

/** The app after `IDLE` without input. */
async function idleApp(catalog: Catalog) {
  // The pause's timer starts with the app: the timers are the test's from before it.
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout'],
    shouldAdvanceTime: true,
  });
  const app = await renderApp({ catalog, view: { st: 'watched' } });
  await screen.findByRole('link', { name: /^Во все тяжкие/ });
  const asked = vi.spyOn(app.backend.tmdb(TEST_CFG)!, 'details');
  act(() => void vi.advanceTimersByTime(IDLE));
  return { ...app, asked };
}

/**
 * Lets the frames' timers and answers run until `check` holds. waitFor's own timeout is one
 * of the timers moved here: a long one.
 */
const eventually = (check: () => void) =>
  waitFor(
    () => {
      act(() => void vi.advanceTimersByTime(1000));
      check();
    },
    { timeout: 600_000 },
  );

it('after the pause shows a frame of «Напотом», asking TMDB for that title alone', async () => {
  wide();
  const { asked } = await idleApp(matrixLater());
  await eventually(() => expect(saver()).toBeVisible());
  expect(saver()).toHaveTextContent('Матрица');
  expect(asked.mock.calls).toEqual([['movie', 603]]);
});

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
  expect(router.state.location.pathname).toBe('/');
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

it('a move of the pointer leaves it (the title is to be reached), a click beside the title closes it; it comes again after a new pause', async () => {
  wide();
  await idleApp(matrixLater());
  await eventually(() => expect(saver()).toBeVisible());
  fireEvent.pointerMove(window, { clientX: 10, clientY: 10 });
  fireEvent.pointerMove(window, { clientX: 200, clientY: 10 });
  expect(saver()).toBeVisible();
  fireEvent.pointerDown(window);
  expect(saver()).toBeNull();
  act(() => void vi.advanceTimersByTime(IDLE));
  await eventually(() => expect(saver()).toBeVisible());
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
  // It has given up: nothing more is asked.
  expect(asked.mock.calls.length).toBe(3);
});

it('a phone has none', async () => {
  wide(false);
  const { asked } = await idleApp(matrixLater());
  act(() => void vi.advanceTimersByTime(60_000));
  expect(saver()).toBeNull();
  expect(asked).not.toHaveBeenCalled();
});
