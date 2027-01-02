import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { visibleItems } from '../../shared/domain/filters';
import { createTestServices, renderAppWith } from '../../test/renderApp';

afterEach(() => vi.restoreAllMocks());

/** Кубик самой страницы, а не шапки: на телефоне шапки у фильма нет. */
const ownDice = () =>
  within(screen.getByRole('main')).queryByRole('button', {
    name: 'Бросить кубик',
  });

it('a title opened by the dice has a dice of its own, one opened from a card has none', async () => {
  const { services } = createTestServices();
  const user = userEvent.setup();
  const { router } = await renderAppWith(services, { path: '/movie/603' });
  await screen.findByRole('main', { name: 'Матрица' });
  expect(ownDice()).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Бросить кубик' }));
  await waitFor(() => expect(ownDice()).not.toBeNull());
  const first = router.state.location.pathname;
  expect(first).not.toBe('/movie/603');
  await user.click(ownDice()!);
  await waitFor(() => expect(router.state.location.pathname).not.toBe(first));
  expect(ownDice()).not.toBeNull();
});

it('the dice never opens an unreleased title of «Напотом»', async () => {
  const { backend, services } = createTestServices();
  const later = visibleItems(services.catalog.get().catalog, {
    status: 'later',
  });
  // Невышедшее всё, кроме последней записи списка.
  const out = later.at(-1)!;
  vi.spyOn(backend.github(services.config.get()), 'follow').mockResolvedValue({
    sha: 's',
    text: JSON.stringify({
      v: 1,
      titles: {
        ...Object.fromEntries(
          later
            .slice(0, -1)
            .map((i) => [i.id, { later: { kind: 'film' }, unreleased: true }]),
        ),
        // Плашка на этой карточке — знак, что файл прочитан.
        'tv:94605': { now: { kind: 'season', season: 3, day: '2026-12-20' } },
      },
    }),
  });
  const user = userEvent.setup();
  const { router } = await renderAppWith(services, { path: '/liked' });
  await screen.findAllByText(/Новое:/);
  // Без отсева выпала бы первая запись списка.
  vi.spyOn(Math, 'random').mockReturnValue(0);
  await user.click(screen.getByRole('button', { name: 'Бросить кубик' }));
  await waitFor(() =>
    expect(router.state.location.pathname).toContain(
      `/${out.media}/${out.tmdb}`,
    ),
  );
  // Кроме открытой, выпадать нечему: кубика нет ни в шапке, ни на странице.
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Бросить кубик' })).toBeNull(),
  );
});
