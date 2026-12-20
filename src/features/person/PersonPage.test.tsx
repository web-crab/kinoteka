import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import fishburne from '../../backend/fixtures/tmdb/person-2975.json';
import lana from '../../backend/fixtures/tmdb/person-9340.json';
import type { TmdbPerson } from '../../shared/tmdb/types';
import { expectNoPhoto, expectWholePhoto } from '../../test/photo';
import {
  createTestServices,
  renderApp,
  TEST_CFG,
  renderAppWith,
} from '../../test/renderApp';
import { seeEverything } from '../../test/seeAll';

afterEach(() => vi.restoreAllMocks());

const win = () => screen.getByRole('dialog');
const awards = () => within(win()).findByRole('region', { name: 'Награды' });

it("Fishburne's window", async () => {
  await renderApp({ path: '/person/2975' });
  expect(
    await within(win()).findByRole('heading', { name: 'Лоренс Фишбёрн' }),
  ).toBeVisible();
  expect(within(win()).getByText('Laurence Fishburne')).toBeVisible();
  expect(
    within(win()).getByText(/^30 июля 1961, \d+ (год|года|лет)$/),
  ).toBeVisible();
  expect(within(win()).getByText('Augusta, Georgia, USA')).toBeVisible();
  expect(within(win()).queryByText(/В ваших списках/)).toBeNull();
  expect(within(win()).queryByRole('button', { name: 'Закрыть' })).toBeNull();
  expect(within(win()).getByRole('button', { name: 'Назад' })).toBeVisible();
});

it('award cards', async () => {
  await renderApp({ path: '/person/2975', images: 'cdn' });
  const region = await awards();
  const cards = within(region).getAllByRole('listitem');
  expect(cards.map((c) => c.textContent)).toEqual([
    expect.stringMatching(/^«Эмми» 2020/),
    expect.stringMatching(/^«Эмми» 1997/),
    expect.stringMatching(/^«Эмми» 1993/),
    expect.stringMatching(/^номинация на «Оскар» 1994/),
    expect.stringMatching(/^номинация на «Эмми» 1996/),
  ]);
  // 56 px wide on a phone, up to 160 on a computer: the browser takes w185 or w342 from the set.
  const img = cards[0]!.querySelector('img');
  expect(img).toHaveAttribute('sizes', '(min-width: 1024px) 160px, 56px');
  expect(img?.getAttribute('srcset')).toContain(
    'https://image.tmdb.org/t/p/w185/5S00zTt1wwdEeIXv9kfMltSHhCG.jpg 185w',
  );
  // The poster shows the work; its title is for a screen reader alone.
  expect(within(cards[0]!).getByText('«FreeRayshawn»')).toHaveClass('sr-only');
  expect(
    within(cards[0]!).getByRole('link', { name: /«FreeRayshawn»/ }),
  ).toBeVisible();
  // TriBeCa is not among his credits: no poster, a clapperboard in its place.
  expect(cards[2]!.querySelector('img')).toBeNull();
  expect(cards[2]!.querySelector('svg.lucide-clapperboard')).not.toBeNull();
  expect(within(cards[2]!).getAllByText(/TriBeCa/)).toHaveLength(1);
  expect(within(cards[3]!).getByText('Мужская роль')).toBeVisible();
  expect(within(region).queryByText(/Лучш/)).toBeNull();
});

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

it('an award without a TMDB work is plain text', async () => {
  await renderApp({ path: '/person/2975' });
  const region = await awards();
  expect(within(region).getAllByRole('link')).toHaveLength(4);
  expect(
    within(region).queryByRole('link', { name: /Пилоты из Таскиги/ }),
  ).toBeNull();
  expect(within(region).getByText('«Пилоты из Таскиги»')).toHaveClass(
    'sr-only',
  );
});

it('no awards, no block', async () => {
  await renderApp({ path: '/person/6384' });
  await within(win()).findByRole('heading', { name: 'Киану Ривз' });
  await within(win()).findByRole('tablist');
  expect(within(win()).queryByRole('region', { name: 'Награды' })).toBeNull();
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
    await within(win()).findAllByRole('link', { name: /^(Топчик )?Матрица/ }),
  ).toHaveLength(2);
  await user.click(within(tabs).getByRole('tab', { name: 'В кинотеке 1' }));
  const panel = within(win()).getByRole('tabpanel');
  const cards = within(panel).getAllByRole('link');
  expect(cards).toHaveLength(1);
  // The score is the memory's: the card shows it before it is in sight.
  expect(cards[0]).toHaveAccessibleName(
    /^Топчик Матрица 1999, боевик, фантастика рейтинг 8\.7/,
  );
});

it('a filmography card shows what a catalog card does: the years and genres, not the role; the IMDb score, and runtime on hover', async () => {
  seeEverything();
  await renderApp({ path: '/person/2975' });
  const panel = await within(win()).findByRole('tabpanel');
  const matrix = await within(panel).findByRole('link', {
    name: /^Топчик Матрица 1999, боевик, фантастика рейтинг 8\.7 /,
  });
  expect(
    within(matrix).getByText('1999, боевик, фантастика'),
  ).toBeInTheDocument();
  expect(within(matrix).getByText('2 ч 16 мин')).toBeInTheDocument();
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

it('one profession and nothing in the catalog: «Фильмография N», no tabs', async () => {
  const { services, backend } = createTestServices({
    catalog: { items: [], tags: [] },
  });
  const raw = structuredClone(lana) as TmdbPerson;
  raw.combined_credits!.crew = raw.combined_credits!.crew!.filter(
    (x) => x.department === 'Directing',
  );
  vi.spyOn(backend.tmdb(TEST_CFG)!, 'person').mockResolvedValue(raw);
  await renderAppWith(services, { path: '/person/9340' });
  const head = await within(win()).findByRole('heading', {
    name: 'Фильмография 2',
  });
  expect(head).toBeVisible();
  // A section heading like those of the title window: 16 px.
  expect(head).toHaveClass('text-base');
  expect(within(win()).queryByRole('tablist')).toBeNull();
});

it('the awards heading is 16 px, as in the title window', async () => {
  await renderApp({ path: '/person/2975' });
  const region = await awards();
  expect(within(region).getByRole('heading', { level: 3 })).toHaveClass(
    'text-base',
  );
});

it('a person who died: both dates and the age at death', async () => {
  const { services, backend } = createTestServices();
  const raw = structuredClone(lana) as TmdbPerson;
  raw.deathday = '2020-03-05';
  vi.spyOn(backend.tmdb(TEST_CFG)!, 'person').mockResolvedValue(raw);
  await renderAppWith(services, { path: '/person/9340' });
  expect(
    await within(win()).findByText(
      '21 июня 1965 — 5 марта 2020, умерла в 54 года',
    ),
  ).toBeVisible();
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

it('the photo is 2:3, whole and at the top', async () => {
  await renderApp({ path: '/person/6384', images: 'cdn' });
  await within(win()).findByRole('heading', { name: 'Киану Ривз' });
  const box = within(win()).getByTestId('person-photo');
  expectWholePhoto(box, '/4D0PpNI0kmP58hgrwGC3wCjxhnm.jpg');
  expect(box).toHaveClass('self-start');
});

it("without a photo the window shows a person's icon in the 2:3 shape", async () => {
  await renderApp({ path: '/person/9340' });
  await within(win()).findByRole('heading', { name: 'Лана Вачовски' });
  expectNoPhoto(within(win()).getByTestId('person-photo'));
});
