import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { visibleItems } from '../../shared/domain/filters';
import { createTestServices, renderAppWith } from '../../test/renderApp';

afterEach(() => vi.restoreAllMocks());

it('the dice never opens an unreleased title of «Напотом»', async () => {
  const { backend, services } = createTestServices();
  const later = visibleItems(services.catalog.get().catalog, {
    st: 'later',
    kd: 'all',
  });
  // Невышедшее всё, кроме последней записи списка.
  const out = later.at(-1)!;
  vi.spyOn(backend.github(services.config.get())!, 'follow').mockResolvedValue({
    sha: 's',
    text: JSON.stringify({
      v: 1,
      date: '2026-12-25',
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
  const { router } = await renderAppWith(services, { path: '/?st=liked' });
  await screen.findAllByText(/Новый сезон/);
  // Без отсева выпала бы первая запись списка.
  vi.spyOn(Math, 'random').mockReturnValue(0);
  await user.click(screen.getByRole('button', { name: 'Случайно' }));
  await waitFor(() =>
    expect(router.state.location.pathname).toContain(
      `/${out.media}/${out.tmdb}`,
    ),
  );
});
