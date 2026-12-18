import { onlineManager } from '@tanstack/react-query';
import { screen, within } from '@testing-library/react';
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

it('offline, a title that is not cached says «Нет связи с TMDB» instead of a skeleton', async () => {
  const { services, backend } = createTestServices();
  vi.spyOn(backend.tmdb(TEST_CFG)!, 'details').mockRejectedValue(
    new TmdbError(0, 'Нет связи с TMDB'),
  );
  onlineManager.setOnline(false);
  await renderAppWith(services, { path: '/movie/999' });
  expect(
    await within(screen.getByRole('dialog')).findByText('Нет связи с TMDB'),
  ).toBeVisible();
  expect(screen.queryByTestId('credits-skeleton')).toBeNull();
});
