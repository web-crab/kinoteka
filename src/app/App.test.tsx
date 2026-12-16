import { screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { renderApp } from '../test/renderApp';

afterEach(() => vi.restoreAllMocks());

it('a direct link gets the catalog beneath it', async () => {
  const { user, container } = renderApp({ path: '/movie/603' });
  expect(history.state).toMatchObject({ depth: 1 });
  const dialog = container.querySelector('dialog')!;
  expect(dialog).toHaveAttribute('open');
  await user.click(screen.getByRole('button', { name: 'Закрыть' }));
  await waitFor(() => expect(location.pathname).toBe('/kinoteka/'));
  await waitFor(() => expect(dialog).not.toHaveAttribute('open'));
});

it('NavRow shows «← Назад» only deeper than one sheet', () => {
  const first = renderApp({ path: '/person/6384', state: { depth: 1 } });
  expect(screen.queryByRole('button', { name: '← Назад' })).toBeNull();
  first.unmount();
  renderApp({ path: '/person/6384', state: { depth: 2 } });
  expect(screen.getByRole('button', { name: '← Назад' })).toBeVisible();
});

it('lazy sheets load', async () => {
  renderApp({ path: '/tags' });
  expect(
    await screen.findByRole('heading', { name: 'Теги' }),
  ).toBeInTheDocument();
});

it('refreshes when the page becomes visible or the network returns, unless saving', () => {
  const { services } = renderApp();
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
