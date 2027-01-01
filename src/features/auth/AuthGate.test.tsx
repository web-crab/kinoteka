import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { FAKE_PASSWORD, seedFakeRemote } from '../../backend/fake';
import fixture from '../../backend/fixtures/catalog.json';
import { fix } from '../../shared/domain/catalog';
import {
  cards,
  createTestServices,
  renderApp,
  TEST_CFG,
  renderAppWith,
} from '../../test/renderApp';

afterEach(() => vi.restoreAllMocks());

const signedOut = { tmdb: '', gh: '' };
const login = () => screen.findByRole('form', { name: 'Вход' });

it('without keys shows the login instead of the page when access.json exists', async () => {
  const { router } = await renderApp({ cfg: signedOut });
  const form = await login();
  expect(
    within(form).getByText(`Тестовый режим — пароль: ${FAKE_PASSWORD}`),
  ).toBeVisible();
  expect(within(form).getByLabelText('Пароль')).toHaveFocus();
  expect(router.state.location.pathname).toBe('/later');
  expect(screen.queryByRole('link', { name: /^Напотом/ })).toBeNull();
});

it.each([{ tmdb: '' }, { gh: '' }])(
  'one key of the two is not enough: %o is the login too',
  async (cfg) => {
    await renderApp({ cfg });
    expect(await login()).toBeVisible();
  },
);

it('without keys and without access.json opens the settings', async () => {
  const { services, backend } = createTestServices({ cfg: signedOut });
  vi.spyOn(backend, 'accessBox').mockResolvedValue(null);
  const { router } = await renderAppWith(services, { path: '/' });
  expect(
    await screen.findByRole('heading', { name: 'Настройки' }),
  ).toBeVisible();
  expect(router.state.location.pathname).toBe('/settings');
  expect(screen.queryByRole('form', { name: 'Вход' })).toBeNull();
  // И по ссылке меню оттуда не уйти: показать нечего.
  await act(() => router.navigate({ to: '/search' }));
  await waitFor(() => expect(router.state.location.pathname).toBe('/settings'));
});

it('without access.json, logging out opens the settings again', async () => {
  const { services, backend } = createTestServices({ cfg: signedOut });
  vi.spyOn(backend, 'accessBox').mockResolvedValue(null);
  const { router } = await renderAppWith(services, { path: '/' });
  await screen.findByRole('heading', { name: 'Настройки' });
  act(() => services.config.set(TEST_CFG));
  await act(() => router.navigate({ to: '/' }));
  act(() => services.config.set({ ...TEST_CFG, ...signedOut }));
  await waitFor(() =>
    expect(router.state.location.pathname).toBe('/settings'),
  );
});

it('signed out later, asks for the login file again: its password may be new by then', async () => {
  const { services, backend } = createTestServices({ cfg: signedOut });
  const accessBox = vi.spyOn(backend, 'accessBox');
  await renderAppWith(services, { path: '/' });
  await login();
  act(() => services.config.set(TEST_CFG));
  act(() => services.config.set({ ...TEST_CFG, ...signedOut }));
  await login();
  expect(accessBox).toHaveBeenCalledTimes(2);
});

it('no answer about access.json is not «no file»: «Ещё раз» instead of the settings, then the login', async () => {
  const { services, backend } = createTestServices({ cfg: signedOut });
  vi.spyOn(backend, 'accessBox').mockRejectedValueOnce(new TypeError('x'));
  const { router } = await renderAppWith(services, { path: '/' });
  const again = await screen.findByRole('button', { name: 'Ещё раз' });
  expect(router.state.location.pathname).toBe('/');
  await userEvent.click(again);
  expect(within(await login()).getByLabelText('Пароль')).toHaveFocus();
});

it('asked again, the words stay until the answer, and no answer leaves the focus on the button', async () => {
  const { services, backend } = createTestServices({ cfg: signedOut });
  const accessBox = vi
    .spyOn(backend, 'accessBox')
    .mockRejectedValueOnce(new TypeError('x'));
  await renderAppWith(services, { path: '/' });
  const again = await screen.findByRole('button', { name: 'Ещё раз' });
  let fail = () => {};
  accessBox.mockReturnValueOnce(
    new Promise((_, no) => (fail = () => no(new TypeError('x')))),
  );
  await userEvent.click(again);
  await userEvent.click(again);
  expect(accessBox).toHaveBeenCalledTimes(2);
  expect(again).toHaveAttribute('aria-busy', 'true');
  await act(async () => fail());
  expect(again).toHaveAttribute('aria-busy', 'false');
  expect(again).toHaveFocus();
});

it('the login comes by itself when the network is back', async () => {
  const { services, backend } = createTestServices({ cfg: signedOut });
  vi.spyOn(backend, 'accessBox').mockRejectedValueOnce(new TypeError('x'));
  await renderAppWith(services, { path: '/' });
  await screen.findByRole('button', { name: 'Ещё раз' });
  act(() => void window.dispatchEvent(new Event('online')));
  expect(await login()).toBeVisible();
});

it('with keys it asks for no login', async () => {
  const { services, backend } = createTestServices();
  const accessBox = vi.spyOn(backend, 'accessBox');
  await renderAppWith(services, { path: '/' });
  expect(screen.queryByRole('form', { name: 'Вход' })).toBeNull();
  expect(accessBox).not.toHaveBeenCalled();
});

it('a wrong password says «Пароль не подошёл»', async () => {
  const { user, services } = await renderApp({ cfg: signedOut });
  const form = await login();
  await user.type(within(form).getByLabelText('Пароль'), 'не тот пароль');
  await user.click(within(form).getByRole('button', { name: 'Войти' }));
  expect(await within(form).findByText('Пароль не подошёл')).toBeVisible();
  expect(within(form).getByRole('button', { name: 'Войти' })).toBeEnabled();
  expect(services.config.get().gh).toBe('');
});

it('while the password is checked, «Войти» is busy, not disabled, and ignores a second submit', async () => {
  const derive = vi
    .spyOn(crypto.subtle, 'deriveKey')
    .mockReturnValue(new Promise<CryptoKey>(() => {}));
  const { user } = await renderApp({ cfg: signedOut });
  const form = await login();
  await user.type(within(form).getByLabelText('Пароль'), FAKE_PASSWORD);
  await user.click(within(form).getByRole('button', { name: 'Войти' }));
  const busy = await within(form).findByRole('button', { name: 'Проверяем…' });
  expect(busy).toHaveAttribute('aria-busy', 'true');
  expect(busy).toBeEnabled();
  await user.type(within(form).getByLabelText('Пароль'), '{Enter}');
  expect(derive).toHaveBeenCalledTimes(1);
});

it('the test password logs in and refreshes', async () => {
  const { user, services, storage } = await renderApp({
    cfg: signedOut,
    catalog: { items: [], tags: [] },
  });
  seedFakeRemote(storage, fix(structuredClone(fixture)), 'fake-2');
  const form = await login();
  await user.type(within(form).getByLabelText('Пароль'), FAKE_PASSWORD);
  await user.click(within(form).getByRole('button', { name: 'Войти' }));
  await waitFor(() => expect(services.config.get()).toEqual(TEST_CFG));
  await waitFor(() => expect(cards()).toHaveLength(3));
  expect(screen.queryByRole('form', { name: 'Вход' })).toBeNull();
});

it('signed out, the settings open by their address: the keys can be entered without the password', async () => {
  await renderApp({ cfg: signedOut, path: '/settings' });
  expect(
    await screen.findByRole('heading', { name: 'Настройки' }),
  ).toBeVisible();
  expect(screen.queryByRole('form', { name: 'Вход' })).toBeNull();
});

it('Enter sends a password filled in without an input event, as password managers do', async () => {
  const { user, services } = await renderApp({ cfg: signedOut });
  const field = within(await login()).getByLabelText('Пароль');
  Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )!.set!.call(field, FAKE_PASSWORD);
  field.focus();
  await user.keyboard('{Enter}');
  await waitFor(() => expect(services.config.get()).toEqual(TEST_CFG));
});

it('Enter logs in even when a browser extension cancels it after the page', async () => {
  const cancel = (e: KeyboardEvent) => {
    if (e.key === 'Enter') e.preventDefault();
  };
  window.addEventListener('keydown', cancel);
  try {
    const { user, services } = await renderApp({ cfg: signedOut });
    const field = within(await login()).getByLabelText('Пароль');
    await user.type(field, `${FAKE_PASSWORD}{Enter}`);
    await waitFor(() => expect(services.config.get()).toEqual(TEST_CFG));
  } finally {
    window.removeEventListener('keydown', cancel);
  }
});
