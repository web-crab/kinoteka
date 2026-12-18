import { screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { renderApp } from '../test/renderApp';

afterEach(() => vi.restoreAllMocks());

it('a direct link: Esc puts the catalog in place of the window', async () => {
  const { user, router } = await renderApp({ path: '/movie/603' });
  expect(
    await screen.findByRole('dialog', { name: 'Матрица' }),
  ).toBeInTheDocument();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  expect(router.history.length).toBe(1);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('NavRow of a sheet shows «← Назад» only deeper than one sheet', async () => {
  const first = await renderApp({ path: '/tags', beneath: ['/'] });
  await screen.findByRole('heading', { name: 'Теги' });
  expect(screen.queryByRole('button', { name: '← Назад' })).toBeNull();
  first.unmount();
  await renderApp({ path: '/tags', beneath: ['/', '/settings'] });
  await screen.findByRole('heading', { name: 'Теги' });
  expect(screen.getByRole('button', { name: '← Назад' })).toBeVisible();
});

it('lazy sheets load', async () => {
  await renderApp({ path: '/tags' });
  expect(
    await screen.findByRole('heading', { name: 'Теги' }),
  ).toBeInTheDocument();
});

it('refreshes when the page becomes visible or the network returns, unless saving', async () => {
  const { services } = await renderApp();
  const refresh = vi.spyOn(services.catalog, 'refresh').mockResolvedValue();
  document.dispatchEvent(new Event('visibilitychange'));
  expect(refresh).toHaveBeenCalledTimes(1);
  window.dispatchEvent(new Event('online'));
  expect(refresh).toHaveBeenCalledTimes(2);
  const hidden = vi
    .spyOn(document, 'visibilityState', 'get')
    .mockReturnValue('hidden');
  document.dispatchEvent(new Event('visibilitychange'));
  expect(refresh).toHaveBeenCalledTimes(2);
  hidden.mockRestore();
  vi.spyOn(services.catalog, 'busy').mockReturnValue(true);
  document.dispatchEvent(new Event('visibilitychange'));
  window.dispatchEvent(new Event('online'));
  expect(refresh).toHaveBeenCalledTimes(2);
});
