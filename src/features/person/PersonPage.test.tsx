import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { renderApp, TEST_CFG } from '../../test/renderApp';

afterEach(() => vi.restoreAllMocks());

const win = () => screen.getByRole('main');
const awards = () => within(win()).findByRole('region', { name: 'Награды' });

it('a person opened from a card has their name before TMDB answers, and leaving too', async () => {
  const { user, backend, router } = await renderApp({ path: '/movie/603' });
  const card = await within(win()).findByRole('link', {
    name: /^Лоренс Фишбёрн/,
  });
  vi.spyOn(backend.tmdb(TEST_CFG)!, 'person').mockReturnValue(
    new Promise(() => {}),
  );
  await user.click(card);
  const name = await within(win()).findByRole('heading', {
    name: 'Лоренс Фишбёрн',
  });
  expect(name).toBeVisible();
  // Адрес меняется раньше страницы: имя не должно пропасть, пока она ещё видна.
  await act(() => router.navigate({ to: '/' }));
  expect(name).toHaveTextContent('Лоренс Фишбёрн');
});

it('an address of nobody: says so and leads home', async () => {
  const { user, router } = await renderApp({ path: '/person/5' });
  expect(await within(win()).findByText('Здесь никого нет')).toBeVisible();
  await user.click(within(win()).getByRole('link', { name: 'На главную' }));
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
});

it('no answer: «Ещё раз» asks again and the person appears', async () => {
  const { user, backend, router } = await renderApp({ path: '/' });
  const asked = vi
    .spyOn(backend.tmdb(TEST_CFG)!, 'person')
    .mockRejectedValue(new Error('offline'));
  await act(() => router.navigate({ to: '/person/$id', params: { id: 2975 } }));
  const retry = await within(win()).findByRole(
    'button',
    { name: 'Ещё раз' },
    { timeout: 5000 },
  );
  asked.mockRestore();
  await user.click(retry);
  expect(
    await within(win()).findByRole('heading', { name: 'Лоренс Фишбёрн' }),
  ).toBeVisible();
});

it('an award card opens its work', async () => {
  const { user, router } = await renderApp({ path: '/person/2975' });
  const region = await awards();
  await user.click(within(region).getByRole('link', { name: /^Эмми 1997/ }));
  await waitFor(() =>
    expect(router.state.location.pathname).toBe('/movie/133958'),
  );
  expect(router.state.location.state).toMatchObject({
    __TSR_index: 1,
    item: { id: 'movie:133958' },
  });
});

it('the first work saved adds «В коллекции», and the cards stay the same', async () => {
  const { user, backend, router } = await renderApp({ path: '/' });
  const tmdb = backend.tmdb(TEST_CFG)!;
  const whole = await tmdb.person(2975);
  // Одна профессия, две работы и ни одной в каталоге: вкладок нет.
  const cast = whole.combined_credits!.cast!.filter((x) =>
    [28, 15765].includes(x.id),
  );
  vi.spyOn(tmdb, 'person').mockResolvedValue({
    ...whole,
    combined_credits: { cast },
  });
  await act(() => router.navigate({ to: '/person/$id', params: { id: 2975 } }));
  const list = await within(win()).findByRole('heading', {
    name: /^Фильмография/,
  });
  const section = list.closest('section')!;
  const [card] = await within(section).findAllByRole('link');
  await user.click(
    within(section).getAllByRole('button', { name: /Напотом/ })[0]!,
  );
  expect(
    await within(win()).findByRole('tab', { name: /^В коллекции/ }),
  ).toBeVisible();
  expect(card).toBeInTheDocument();
});

it('a card opens its title one step deeper', async () => {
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

it('the photo opens the photos over the page, a step of history; «Закрыть» is a step back', async () => {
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
