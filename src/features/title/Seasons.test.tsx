import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import {
  createTestServices,
  renderApp,
  renderAppWith,
  TEST_CFG,
} from '../../test/renderApp';

// The seasons of a series' window: choosing one, its address, what is asked of TMDB. How
// the row looks is seen on the dev server, not here.

const win = () => screen.getByRole('dialog');
const seasons = () => within(win()).findByRole('region', { name: 'Сезоны' });
const season = async (n: number) =>
  within(await seasons()).getByRole('button', {
    name: new RegExp(`^${n} сезон`),
  });
const cast = () => within(win()).getByRole('region', { name: 'В ролях' });
/** In the cast of season 1, not among the series' own. */
const ONLY_SEASON = 'Шон Бин';
const ONLY_SERIES = 'Дейенерис Таргариен';
const makers = () => within(win()).getByRole('region', { name: 'Создатели' });
/** Wrote half of season 1, none of the series' last one. */
const SEASON_WRITER = 'Сценарист первого сезона';

/** The app at an address, every season asked of TMDB counted. */
async function open(path: string, fail = false) {
  const { services, backend } = createTestServices();
  const asked = vi.spyOn(backend.tmdb(TEST_CFG)!, 'seasonWindow');
  if (fail) asked.mockRejectedValue(new Error('no network'));
  const made = await renderAppWith(services, { path });
  return { ...made, asked, user: userEvent.setup() };
}

it('a season chosen: its cast, its number in the address, no step of history', async () => {
  const { user, router, asked } = await open('/tv/1399?st=dropped');
  expect(asked).not.toHaveBeenCalled();
  await user.hover(await season(1));
  expect(asked).not.toHaveBeenCalled();
  await user.click(await season(1));
  expect(await within(cast()).findByText(ONLY_SEASON)).toBeVisible();
  expect(router.state.location.search).toEqual({ st: 'dropped', season: 1 });
  expect(router.history.length).toBe(1);
  expect(await season(1)).toHaveAttribute('aria-pressed', 'true');
  expect(asked).toHaveBeenCalledTimes(1);
  expect(asked).toHaveBeenCalledWith(1399, 1);
});

it('the chosen season pressed again: the series is back, the address clean', async () => {
  const { user, router } = await open('/tv/1399?season=1');
  expect(await within(cast()).findByText(ONLY_SEASON)).toBeVisible();
  await user.click(await season(1));
  await waitFor(() => expect(router.state.location.search).toEqual({}));
  expect(within(cast()).queryByText(ONLY_SEASON)).toBeNull();
  expect(within(cast()).getByText(ONLY_SERIES)).toBeVisible();
});

it('Esc with a season chosen leaves the window', async () => {
  const { user, router } = await renderApp({
    path: '/tv/1399?st=dropped',
    beneath: ['/?st=dropped'],
  });
  await user.click(await season(1));
  await waitFor(() =>
    expect(router.state.location.search).toMatchObject({ season: 1 }),
  );
  await user.keyboard('{Escape}');
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  expect(router.state.location.search).toEqual({ st: 'dropped' });
});

it('a season with nothing of its own, and one that did not come: the series stays', async () => {
  const empty = await open('/tv/1399?season=2');
  expect(await season(2)).toHaveAttribute('aria-pressed', 'true');
  await waitFor(() => expect(empty.asked).toHaveBeenCalledWith(1399, 2));
  expect(await within(cast()).findByText(ONLY_SERIES)).toBeVisible();
  expect(
    within(win()).getByRole('region', { name: 'О чём' }),
  ).toHaveTextContent(/Вестероса/);
  expect(screen.queryByRole('alert')).toBeNull();
  empty.unmount();

  const failed = await open('/tv/1399?season=1', true);
  await waitFor(() => expect(failed.asked).toHaveBeenCalled());
  expect(await within(cast()).findByText(ONLY_SERIES)).toBeVisible();
  expect(within(cast()).queryByText(ONLY_SEASON)).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
});

it('a season the series has not: none is chosen, nothing is asked', async () => {
  for (const junk of ['99', 'abc', '0', '-1', '1.5']) {
    const { asked, unmount } = await open(`/tv/1399?season=${junk}`);
    await seasons();
    expect(
      within(await seasons()).queryByRole('button', { pressed: true }),
    ).toBeNull();
    expect(asked).not.toHaveBeenCalled();
    unmount();
  }
});

it('a film has no seasons', async () => {
  await open('/movie/603');
  await within(win()).findByRole('region', { name: 'В ролях' });
  expect(within(win()).queryByRole('region', { name: 'Сезоны' })).toBeNull();
});

it('the arrow to a neighbour of the list drops the season', async () => {
  const { user, router } = await renderApp({ path: '/?st=liked' });
  const card = within(screen.getByRole('main'))
    .getAllByRole('link')
    .find((a) => /\/tv\/94605/.test(a.getAttribute('href') ?? ''))!;
  await user.click(card);
  await screen.findByRole('dialog');
  router.navigate({
    to: '.',
    search: (s: Record<string, unknown>) => ({ ...s, season: 1 }),
    replace: true,
    state: true,
  });
  await waitFor(() =>
    expect(router.state.location.search).toMatchObject({ season: 1 }),
  );
  const arrow =
    screen.queryByRole('button', { name: 'Следующая в списке' }) ??
    screen.getByRole('button', { name: 'Предыдущая в списке' });
  await user.click(arrow);
  await waitFor(() =>
    expect(router.state.location.pathname).not.toBe('/tv/94605'),
  );
  expect(router.state.location.search).toEqual({ st: 'liked' });
});

it("a season chosen: its writers among the makers; let go, the series' own again", async () => {
  const { user } = await open('/tv/1399');
  await user.click(await season(1));
  expect(await within(makers()).findByText(SEASON_WRITER)).toBeVisible();
  // Who made the series stays, whatever the season.
  expect(within(makers()).getByText('Дэвид Бениофф')).toBeVisible();
  await user.click(await season(1));
  await waitFor(() =>
    expect(within(makers()).queryByText(SEASON_WRITER)).toBeNull(),
  );
  expect(within(makers()).getByText('Дэвид Бениофф')).toBeVisible();
});

it('a season without writers leaves the makers of the series', async () => {
  const { asked } = await open('/tv/1399?season=2');
  await waitFor(() => expect(asked).toHaveBeenCalledWith(1399, 2));
  expect(
    await within(makers()).findByText('Джордж Р. Р. Мартин'),
  ).toBeVisible();
});
