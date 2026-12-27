import { afterEach, expect, it, vi } from 'vitest';
import { renderApp } from '../test/renderApp';

afterEach(() => vi.restoreAllMocks());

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
