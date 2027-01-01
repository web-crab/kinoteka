import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import {
  createTestServices,
  renderApp,
  renderAppWith,
  TEST_CFG,
} from '../../test/renderApp';

// Сезоны на странице сериала: выбор, адрес, что спрашивают у TMDB. Как выглядит ряд, видно на
// dev-сервере.

const win = () => screen.getByRole('main');
const seasons = () => within(win()).findByRole('region', { name: 'Сезоны' });
const season = async (n: number) =>
  within(await seasons()).getByRole('button', {
    name: new RegExp(`^${n} сезон`),
  });
const cast = () => within(win()).getByRole('region', { name: /^В ролях/ });
/** В составе первого сезона, но не среди людей сериала. */
const ONLY_SEASON = 'Шон Бин';
const ONLY_SERIES = 'Дейенерис Таргариен';

afterEach(() => vi.useRealTimers());

/** Последний сезон, 8-й, окно спрашивает само. */
const LAST = [1399, 8];

/** Сайт по адресу; каждый сезон, спрошенный у TMDB, сосчитан. */
async function open(path: string, fail = false) {
  const { services, backend } = createTestServices();
  const asked = vi.spyOn(backend.tmdb(TEST_CFG)!, 'season');
  if (fail) asked.mockRejectedValue(new Error('no network'));
  const made = await renderAppWith(services, { path });
  return { ...made, asked, user: userEvent.setup() };
}

it('a season chosen: its cast, its number in the address, no step of history', async () => {
  const { user, router, asked } = await open('/tv/1399');
  await user.hover(await season(1));
  expect(asked.mock.calls).toEqual([LAST]);
  await user.click(await season(1));
  expect(await within(cast()).findByText(ONLY_SEASON)).toBeVisible();
  expect(router.state.location.search).toEqual({ season: 1 });
  expect(router.history.length).toBe(1);
  expect(await season(1)).toHaveAttribute('aria-pressed', 'true');
  expect(asked.mock.calls).toEqual([LAST, [1399, 1]]);
});

it('the chosen season pressed again: the series is back, the address clean', async () => {
  const { user, router } = await open('/tv/1399?season=1');
  expect(await within(cast()).findByText(ONLY_SEASON)).toBeVisible();
  await user.click(await season(1));
  await waitFor(() => expect(router.state.location.search).toEqual({}));
  expect(within(cast()).queryByText(ONLY_SEASON)).toBeNull();
  expect(within(cast()).getByText(ONLY_SERIES)).toBeVisible();
});

it('one season after another: the first stays till the next one comes; after none, the series does', async () => {
  const { user, asked } = await open('/tv/1399?season=1');
  expect(await within(cast()).findByText(ONLY_SEASON)).toBeVisible();
  asked.mockReturnValue(new Promise(() => {}));
  await user.click(await season(2));
  await waitFor(() => expect(asked).toHaveBeenLastCalledWith(1399, 2));
  expect(within(cast()).getByText(ONLY_SEASON)).toBeVisible();
  await user.click(await season(2));
  expect(await within(cast()).findByText(ONLY_SERIES)).toBeVisible();
  await user.click(await season(3));
  await waitFor(() => expect(asked).toHaveBeenLastCalledWith(1399, 3));
  expect(within(cast()).getByText(ONLY_SERIES)).toBeVisible();
});

it('«Назад» with a season chosen leaves the page', async () => {
  const { user, router } = await renderApp({
    path: '/tv/1399',
    beneath: ['/dropped'],
  });
  await user.click(await season(1));
  await waitFor(() =>
    expect(router.state.location.search).toMatchObject({ season: 1 }),
  );
  act(() => router.history.back());
  await waitFor(() => expect(router.state.location.pathname).toBe('/dropped'));
});

it('a season with nothing of its own: the series stays', async () => {
  const { asked } = await open('/tv/1399?season=2');
  expect(await season(2)).toHaveAttribute('aria-pressed', 'true');
  await waitFor(() => expect(asked).toHaveBeenCalledWith(1399, 2));
  expect(await within(cast()).findByText(ONLY_SERIES)).toBeVisible();
  expect(
    within(win()).getByRole('region', { name: 'О чём' }),
  ).toHaveTextContent(/Вестероса/);
  expect(screen.queryByRole('alert')).toBeNull();
});

it('a season that did not come says so, and «Ещё раз» brings it', async () => {
  const { user, asked } = await open('/tv/1399?season=1', true);
  const again = await within(win()).findByRole('button', { name: 'Ещё раз' });
  expect(within(win()).getByText('Сезон задерживается')).toBeVisible();
  expect(within(cast()).getByText(ONLY_SERIES)).toBeVisible();
  asked.mockRestore();
  await user.click(again);
  expect(await within(cast()).findByText(ONLY_SEASON)).toBeVisible();
  expect(within(win()).queryByText('Сезон задерживается')).toBeNull();
});

it('a season the series has not: none is chosen, nothing is asked', async () => {
  for (const junk of ['99', 'abc', '0', '-1', '1.5']) {
    const { asked, unmount } = await open(`/tv/1399?season=${junk}`);
    await seasons();
    expect(
      within(await seasons()).queryByRole('button', { pressed: true }),
    ).toBeNull();
    expect(asked.mock.calls).toEqual([LAST]);
    unmount();
  }
});

it('a season without a date: one episode at most is ahead, many came out long ago', async () => {
  const { services, backend } = createTestServices();
  const tmdb = backend.tmdb(TEST_CFG)!;
  const real = tmdb.details.bind(tmdb);
  vi.spyOn(tmdb, 'details').mockImplementation(async (...args) => {
    const raw = await real(...args);
    const undated = { 1: 10, 6: 0, 7: 1 } as Record<number, number>;
    return {
      ...raw,
      seasons: raw.seasons?.map((s) =>
        s.season_number in undated
          ? { ...s, air_date: null, episode_count: undated[s.season_number]! }
          : s,
      ),
    };
  });
  await renderAppWith(services, { path: '/tv/1399' });
  expect(await season(1)).toHaveTextContent('10 серий');
  expect(await season(7)).toHaveTextContent('Впереди');
  expect(await season(6)).toHaveTextContent('Впереди');
});

it('the arrow to a neighbour of the list drops the season', async () => {
  const { user, router } = await renderApp({ path: '/liked' });
  const card = within(screen.getByRole('main'))
    .getAllByRole('link')
    .find((a) => /\/tv\/94605/.test(a.getAttribute('href') ?? ''))!;
  await user.click(card);
  await act(() =>
    router.navigate({
      to: '/$media/$id',
      params: { media: 'tv', id: 94605 },
      search: { season: 1 },
      replace: true,
      state: true,
    }),
  );
  await waitFor(() =>
    expect(router.state.location.search).toMatchObject({ season: 1 }),
  );
  const arrow =
    screen.queryByRole('link', { name: 'Следующая в списке' }) ??
    screen.getByRole('link', { name: 'Предыдущая в списке' });
  await user.click(arrow);
  await waitFor(() =>
    expect(router.state.location.pathname).not.toBe('/tv/94605'),
  );
  expect(router.state.location.search).toEqual({});
});

it('a season ahead is told by its day, not by its year', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-15T12:00:00') });
  const { services, backend } = createTestServices();
  const tmdb = backend.tmdb(TEST_CFG)!;
  const real = await tmdb.details('tv', 1399);
  const days: Record<number, string> = { 1: '2027-03-15', 2: '2027-06-01' };
  vi.spyOn(tmdb, 'details').mockResolvedValue({
    ...real,
    seasons: real.seasons?.map((s) => ({
      ...s,
      air_date: days[s.season_number] ?? s.air_date,
    })),
  });
  await renderAppWith(services, { path: '/tv/1399' });
  expect(await season(1)).toHaveTextContent('10 серий');
  expect(await season(2)).toHaveTextContent('Выйдет в 2027');
});
