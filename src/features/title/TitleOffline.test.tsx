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

it('offline, a title that is not cached says so instead of a skeleton', async () => {
  const { services, backend } = createTestServices();
  vi.spyOn(backend.tmdb(TEST_CFG)!, 'details').mockRejectedValue(
    new TmdbError(0, 'Нет связи с TMDB'),
  );
  onlineManager.setOnline(false);
  await renderAppWith(services, { path: '/movie/999' });
  expect(
    await within(screen.getByRole('main')).findByText(
      'Сведения не загрузились',
    ),
  ).toBeVisible();
  expect(screen.queryByTestId('facts-skeleton')).toBeNull();
});

it('«Повторить» asks TMDB again, and the focus goes to the name when the button leaves', async () => {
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
    { name: 'Повторить' },
    { timeout: 5000 },
  );
  const asked = details.mock.calls.length;
  await user.click(again);
  expect(await main.findByRole('region', { name: 'О чём' })).toBeVisible();
  expect(details.mock.calls.length).toBe(asked + 1);
  expect(main.getByRole('heading', { name: 'Матрица' })).toHaveFocus();
});

it('a key TMDB does not take leads to the settings', async () => {
  const { services, backend } = createTestServices();
  vi.spyOn(backend.tmdb(TEST_CFG)!, 'details').mockRejectedValue(
    new TmdbError(401, 'TMDB не принял ключ'),
  );
  await renderAppWith(services, { path: '/movie/603' });
  const main = within(screen.getByRole('main'));
  expect(await main.findByText('Нужен ключ TMDB')).toBeVisible();
  expect(main.getByRole('link', { name: 'в настройках' })).toHaveAttribute(
    'href',
    expect.stringMatching(/settings$/),
  );
  expect(main.queryByRole('button', { name: 'Повторить' })).toBeNull();
});
