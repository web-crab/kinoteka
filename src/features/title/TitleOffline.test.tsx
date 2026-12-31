import { onlineManager } from '@tanstack/react-query';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { TmdbError } from '../../shared/tmdb/client';
import {
  createTestServices,
  TEST_CFG,
  renderAppWith,
} from '../../test/renderApp';

afterEach(() => {
  onlineManager.setOnline(true);
  vi.restoreAllMocks();
});

it('offline, a title that is not cached says it did not load instead of a skeleton', async () => {
  const { services, backend } = createTestServices();
  vi.spyOn(backend.tmdb(TEST_CFG)!, 'details').mockRejectedValue(
    new TmdbError(0, 'Нет связи с TMDB'),
  );
  onlineManager.setOnline(false);
  await renderAppWith(services, { path: '/movie/999' });
  expect(
    await within(screen.getByRole('main')).findByText('Фильм задерживается'),
  ).toBeVisible();
  expect(screen.queryByTestId('facts-skeleton')).toBeNull();
});

it('«Ещё раз» asks TMDB again, and the focus goes to the name when the button leaves', async () => {
  const { services, backend } = createTestServices();
  const details = vi
    .spyOn(backend.tmdb(TEST_CFG)!, 'details')
    // Сайт и сам пробует второй раз.
    .mockRejectedValueOnce(new TmdbError(500, 'TMDB: ошибка 500'))
    .mockRejectedValueOnce(new TmdbError(500, 'TMDB: ошибка 500'));
  const user = userEvent.setup();
  await renderAppWith(services, { path: '/movie/603' });
  const main = within(screen.getByRole('main'));
  const again = await main.findByRole(
    'button',
    { name: 'Ещё раз' },
    { timeout: 5000 },
  );
  const asked = details.mock.calls.length;
  await user.click(again);
  expect(await main.findByRole('region', { name: 'О чём' })).toBeVisible();
  expect(details.mock.calls.length).toBe(asked + 1);
  expect(main.getByRole('heading', { name: 'Матрица' })).toHaveFocus();
});

it("TMDB is slow: the title's lists and tags work before the answer, and stay after it is taken off", async () => {
  const { services, backend } = createTestServices();
  vi.spyOn(backend.tmdb(TEST_CFG)!, 'details').mockReturnValue(
    new Promise(() => {}),
  );
  const user = userEvent.setup();
  await renderAppWith(services, { path: '/movie/603' });
  const main = within(screen.getByRole('main'));
  const liked = main.getByRole('button', { name: 'Топчик' });
  expect(main.getByTestId('facts-skeleton')).toBeInTheDocument();
  expect(main.getByRole('button', { name: 'Тег' })).toBeVisible();
  await user.click(liked);
  expect(liked).toHaveAttribute('aria-pressed', 'false');
  await user.click(main.getByRole('button', { name: 'Напотом' }));
  expect(
    services.catalog.get().catalog.items.find((i) => i.id === 'movie:603'),
  ).toMatchObject({ status: 'later' });
});
