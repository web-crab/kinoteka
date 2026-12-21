import { act, screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { addTag } from '../shared/domain/catalog';
import { renderApp } from '../test/renderApp';

const retry = () => screen.findByRole('button', { name: 'Повторить' });

/** A change whose save GitHub refuses with `status`. */
async function failed(status: number) {
  const app = await renderApp();
  app.backend.remote.failNext(status);
  act(() => app.services.catalog.change(addTag('movie:603', 'мой'), 'моя'));
  await act(() => app.services.catalog.idle());
  return app;
}

it('a failed save stays in sight until «Повторить» sends it', async () => {
  const { user, services, backend } = await failed(500);
  expect(services.catalog.get().unsaved).toBe(1);
  await user.click(await retry());
  await act(() => services.catalog.idle());
  expect(backend.remote.log()).toEqual(['моя']);
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Повторить' })).toBeNull(),
  );
});

it('«Повторить» that fails again leaves the change waiting', async () => {
  const { user, services, backend } = await failed(500);
  backend.remote.failNext(500);
  await user.click(await retry());
  await act(() => services.catalog.idle());
  expect(backend.remote.log()).toEqual([]);
  expect(await retry()).toBeVisible();
  expect(services.catalog.get().unsaved).toBe(1);
});

it('the network returns: the unsaved change goes by itself', async () => {
  const { services, backend } = await failed(0);
  await retry();
  act(() => void window.dispatchEvent(new Event('online')));
  await act(() => services.catalog.idle());
  expect(backend.remote.log()).toEqual(['моя']);
  expect(services.catalog.get().unsaved).toBe(0);
});
