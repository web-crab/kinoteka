import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import fishburne from '../../backend/fixtures/tmdb/person-2975.json';
import type { TmdbPerson } from '../../shared/tmdb/types';
import {
  createTestServices,
  renderApp,
  TEST_CFG,
  renderAppWith,
} from '../../test/renderApp';

afterEach(() => vi.restoreAllMocks());

const win = () => screen.getByRole('dialog');
const awards = () => within(win()).findByRole('region', { name: 'Награды' });

it('an award card opens its work', async () => {
  const { user, router } = await renderApp({ path: '/person/2975' });
  const region = await awards();
  await user.click(within(region).getByRole('link', { name: /^«Эмми» 1997/ }));
  await waitFor(() =>
    expect(router.state.location.pathname).toBe('/movie/133958'),
  );
  expect(router.state.location.state).toMatchObject({
    __TSR_index: 1,
    item: { id: 'movie:133958' },
  });
});

it('profession tabs', async () => {
  const { user } = await renderApp({ path: '/person/2975' });
  const tabs = await within(win()).findByRole('tablist');
  expect(
    within(tabs)
      .getAllByRole('tab')
      .map((t) => t.textContent),
  ).toEqual(['Актёр 6', 'Режиссёр 1', 'В кинотеке 1']);
  expect(within(tabs).getByRole('tab', { name: 'Актёр 6' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  expect(
    await within(within(win()).getByRole('tabpanel')).findAllByRole('link', {
      name: /^(Топчик )?Матрица/,
    }),
  ).toHaveLength(2);
  await user.click(within(tabs).getByRole('tab', { name: 'В кинотеке 1' }));
  const panel = within(win()).getByRole('tabpanel');
  const cards = within(panel).getAllByRole('link');
  expect(cards).toHaveLength(1);
  // The score is the memory's: the card shows it before it is in sight.
  expect(cards[0]).toHaveAccessibleName(
    /^Топчик Матрица 1999, 2 ч 16 мин Боевик, фантастика рейтинг 8\.7/,
  );
});

it('sorting', async () => {
  const { user } = await renderApp({ path: '/person/2975' });
  const panel = await within(win()).findByRole('tabpanel');
  // The best first waits for the memory to be read.
  await within(panel).findAllByRole('link');
  const first = () => within(panel).getAllByRole('link')[0];
  expect(first()).toHaveAccessibleName(/^Топчик Матрица 1999/);
  const order = within(win()).getByRole('combobox', { name: 'Порядок' });
  expect(order).toHaveDisplayValue('Сначала лучшие');
  await user.selectOptions(order, 'Сначала новые');
  expect(first()).toHaveAccessibleName(/^#FreeRayshawn 2020/);
});

it("«Сначала лучшие» is IMDb's score, not TMDB's order or popularity", async () => {
  const { services, backend } = createTestServices({
    catalog: { items: [], tags: [] },
  });
  const raw = structuredClone(fishburne) as TmdbPerson;
  const matrix = raw.combined_credits!.cast![0]!;
  // TMDB puts «Ходячий замок» (8.2) first and finds it more watched now (popularity, in
  // the raw answer); IMDb scores the Matrix higher (8.7).
  raw.combined_credits!.cast!.unshift({
    ...matrix,
    id: 4935,
    title: 'Ходячий замок',
    release_date: '2004-11-19',
    ...{ popularity: 500 },
  });
  vi.spyOn(backend.tmdb(TEST_CFG)!, 'person').mockResolvedValue(raw);
  await renderAppWith(services, { path: '/person/2975' });
  const panel = await within(win()).findByRole('tabpanel');
  const links = await within(panel).findAllByRole('link');
  expect(links[0]).toHaveAccessibleName(/^Матрица 1999/);
  expect(links[1]).toHaveAccessibleName(/^Ходячий замок 2004/);
});

it('Lana: director and writer, and the catalog has her film', async () => {
  await renderApp({ path: '/person/9340' });
  const tabs = await within(win()).findByRole('tablist');
  expect(
    within(tabs)
      .getAllByRole('tab')
      .map((t) => t.textContent),
  ).toEqual(['Режиссёр 2', 'Сценарист 1', 'В кинотеке 1']);
});

it('a card opens its title one window deeper', async () => {
  const user = userEvent.setup();
  const { router } = await renderApp({ path: '/person/2975' });
  const panel = await within(win()).findByRole('tabpanel');
  await user.click(
    await within(panel).findByRole('link', { name: /^Матрица: Перезагрузка/ }),
  );
  await waitFor(() =>
    expect(router.state.location.pathname).toBe('/movie/604'),
  );
  expect(router.state.location.state).toMatchObject({
    __TSR_index: 1,
    item: { id: 'movie:604' },
  });
});

it('the skeleton while loading, the error text on failure', async () => {
  const { services, backend } = createTestServices();
  const tmdb = backend.tmdb(TEST_CFG)!;
  const person = tmdb.person.bind(tmdb);
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  vi.spyOn(tmdb, 'person').mockImplementationOnce(async (id) => {
    await held;
    return person(id);
  });
  const ok = await renderAppWith(services, { path: '/person/6384' });
  expect(screen.getByTestId('person-skeleton')).toBeInTheDocument();
  answer();
  await waitFor(() =>
    expect(screen.queryByTestId('person-skeleton')).toBeNull(),
  );
  ok.unmount();
  const { user, router } = await renderApp({ path: '/person/1' });
  expect(await within(win()).findByText('TMDB: ошибка 404')).toBeVisible();
  expect(screen.queryByTestId('person-skeleton')).toBeNull();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
});

it('the photo opens the photos over the window, a step of history; «Закрыть» is a step back', async () => {
  const { user, router } = await renderApp({
    path: '/person/2975',
    beneath: ['/'],
  });
  await user.click(
    await within(win()).findByRole('button', { name: 'Фото: 4' }),
  );
  const viewer = await screen.findByRole('dialog', { name: 'Фото' });
  expect(router.state.location).toMatchObject({
    pathname: '/person/2975/photos',
    search: { n: 1 },
    state: { __TSR_index: 2 },
  });
  expect(within(viewer).getByText('1 / 4')).toBeVisible();
  await user.click(
    within(viewer).getByRole('button', { name: 'Следующее фото' }),
  );
  expect(await within(viewer).findByText('2 / 4')).toBeVisible();
  await user.click(within(viewer).getByRole('button', { name: 'Закрыть' }));
  await waitFor(() =>
    expect(router.state.location).toMatchObject({
      pathname: '/person/2975',
      state: { __TSR_index: 1 },
    }),
  );
  expect(screen.queryByRole('dialog', { name: 'Фото' })).toBeNull();
  expect(router.history.length).toBe(3);
});

it('a person with one photo has no photos to open', async () => {
  const { services, backend } = createTestServices();
  const raw = structuredClone(fishburne) as TmdbPerson;
  delete raw.images;
  vi.spyOn(backend.tmdb(TEST_CFG)!, 'person').mockResolvedValue(raw);
  await renderAppWith(services, { path: '/person/2975' });
  await within(win()).findByTestId('person-photo');
  expect(within(win()).queryByRole('button', { name: /^Фото/ })).toBeNull();
});
