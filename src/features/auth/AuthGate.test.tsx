import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { FAKE_PASSWORD, seedFakeRemote } from '../../backend/fake';
import fixture from '../../backend/fixtures/catalog.json';
import { fix } from '../../shared/domain/catalog';
import {
  createTestServices,
  renderApp,
  TEST_CFG,
  renderAppWith,
} from '../../test/renderApp';

afterEach(() => vi.restoreAllMocks());

const signedOut = { tmdb: '', gh: '', omdb: '' };
const login = () => screen.findByRole('dialog', { name: 'Вход' });

it('without keys shows the login when access.json exists', async () => {
  const { router } = await renderApp({ cfg: signedOut });
  const dialog = await login();
  expect(
    within(dialog).getByText(`Тестовый режим — пароль: ${FAKE_PASSWORD}`),
  ).toBeVisible();
  expect(within(dialog).getByLabelText('Пароль')).toHaveFocus();
  expect(router.state.location.pathname).toBe('/');
});

it('without keys and without access.json opens the settings', async () => {
  const { services, backend } = createTestServices({ cfg: signedOut });
  vi.spyOn(backend, 'accessBox').mockResolvedValue(null);
  const { router } = await renderAppWith(services, { path: '/' });
  expect(
    await screen.findByRole('heading', { name: 'Настройки' }),
  ).toBeVisible();
  expect(router.state.location.pathname).toBe('/settings');
  expect(screen.queryByRole('dialog', { name: 'Вход' })).toBeNull();
});

it('with keys refreshes the catalog and shows no login', async () => {
  const { services, backend } = createTestServices();
  const accessBox = vi.spyOn(backend, 'accessBox');
  const refresh = vi.spyOn(services.catalog, 'refresh');
  await renderAppWith(services, { path: '/' });
  await waitFor(() => expect(refresh).toHaveBeenCalled());
  expect(accessBox).not.toHaveBeenCalled();
});

it('a wrong password says «Неверный пароль»', async () => {
  const { user, services } = await renderApp({ cfg: signedOut });
  const dialog = await login();
  await user.type(within(dialog).getByLabelText('Пароль'), 'не тот пароль');
  await user.click(within(dialog).getByRole('button', { name: 'Войти' }));
  expect(await within(dialog).findByText('Неверный пароль')).toBeVisible();
  expect(within(dialog).getByRole('button', { name: 'Войти' })).toBeEnabled();
  expect(services.config.get().gh).toBe('');
});

it('while the password is checked, «Войти» is busy, not disabled, and ignores a second submit', async () => {
  const derive = vi
    .spyOn(crypto.subtle, 'deriveKey')
    .mockReturnValue(new Promise<CryptoKey>(() => {}));
  const { user } = await renderApp({ cfg: signedOut });
  const dialog = await login();
  await user.type(within(dialog).getByLabelText('Пароль'), FAKE_PASSWORD);
  await user.click(within(dialog).getByRole('button', { name: 'Войти' }));
  const busy = await within(dialog).findByRole('button', { name: 'Проверяю…' });
  expect(busy).toHaveAttribute('aria-busy', 'true');
  expect(busy).toBeEnabled();
  await user.type(within(dialog).getByLabelText('Пароль'), '{Enter}');
  expect(derive).toHaveBeenCalledTimes(1);
});

it('the test password logs in and refreshes', async () => {
  const { user, services, storage } = await renderApp({
    cfg: signedOut,
    catalog: { items: [], tags: [] },
  });
  seedFakeRemote(storage, fix(structuredClone(fixture)));
  const dialog = await login();
  await user.type(within(dialog).getByLabelText('Пароль'), FAKE_PASSWORD);
  await user.click(within(dialog).getByRole('button', { name: 'Войти' }));
  await waitFor(() => expect(services.config.get()).toEqual(TEST_CFG));
  expect(await screen.findByText('Вход выполнен')).toBeVisible();
  await waitFor(() =>
    // The cards of the list: the type and the filters over them are links too.
    expect(
      within(screen.getByRole('main'))
        .getAllByRole('link')
        .filter((a) => /\/(movie|tv)\/\d+/.test(a.getAttribute('href') ?? '')),
    ).toHaveLength(3),
  );
  expect(screen.queryByRole('dialog', { name: 'Вход' })).toBeNull();
});

it('«Ввести ключи вручную» opens the settings', async () => {
  const { user, router } = await renderApp({ cfg: signedOut });
  const dialog = await login();
  await user.click(
    within(dialog).getByRole('button', { name: 'Ввести ключи вручную' }),
  );
  expect(
    await screen.findByRole('heading', { name: 'Настройки' }),
  ).toBeVisible();
  expect(router.state.location.pathname).toBe('/settings');
  expect(screen.queryByRole('dialog', { name: 'Вход' })).toBeNull();
});
