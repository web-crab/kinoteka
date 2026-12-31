import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { setKinopoiskKey } from '../../shared/domain/kinopoisk';
import { setRezka } from '../../shared/domain/rezka';
import { unseal, type SealedBox } from '../../shared/crypto/seal';
import { downloadText } from '../../shared/lib/download';
import { TmdbError, type TmdbClient } from '../../shared/tmdb/client';
import { renderApp, TEST_CFG } from '../../test/renderApp';

vi.mock('../../shared/lib/download', () => ({ downloadText: vi.fn() }));

beforeEach(() => vi.mocked(downloadText).mockClear());
afterEach(() => vi.restoreAllMocks());

const page = async () => {
  const title = await screen.findByRole('heading', { name: 'Настройки' });
  return title.closest('main')!;
};

it('saving a new TMDB key runs a failed search again, with the new key', async () => {
  const { user, backend, router } = await renderApp();
  const old = backend.tmdb(TEST_CFG)!;
  const fresh: TmdbClient = { ...old };
  vi.spyOn(old, 'search').mockRejectedValue(
    new TmdbError(401, 'TMDB не принял ключ'),
  );
  const tmdbOf = backend.tmdb;
  vi.spyOn(backend, 'tmdb').mockImplementation((cfg) =>
    cfg.tmdb === 'new-tmdb-key' ? fresh : tmdbOf(cfg),
  );
  await user.type(screen.getByRole('searchbox', { name: 'Поиск' }), 'мат');
  expect(await screen.findByText('Фильмы задерживаются')).toBeVisible();
  await act(() => router.navigate({ to: '/settings' }));
  const main = await page();
  const key = within(main).getByLabelText('Ключ TMDB');
  await user.clear(key);
  await user.type(key, 'new-tmdb-key');
  await user.click(within(main).getByRole('button', { name: 'Сохранить' }));
  expect(
    await screen.findByRole('link', { name: /^Матрица: Перезагрузка/ }),
  ).toBeVisible();
  expect(screen.queryByText('Фильмы задерживаются')).toBeNull();
});

it('save trims the values', async () => {
  const { user, services, router } = await renderApp({ path: '/settings' });
  const main = await page();
  const tmdb = within(main).getByLabelText('Ключ TMDB');
  await user.clear(tmdb);
  await user.type(tmdb, '  new-tmdb  ');
  await user.click(within(main).getByRole('button', { name: 'Сохранить' }));
  expect(services.config.get()).toEqual({ ...TEST_CFG, tmdb: 'new-tmdb' });
  expect(await screen.findByText('Сохранено')).toBeVisible();
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
});

it('both keys are needed: an empty field says so, and nothing is saved', async () => {
  const { user, services } = await renderApp({
    path: '/settings',
    cfg: { tmdb: '', gh: '' },
  });
  const main = within(await page());
  const [tmdb, gh] = [
    main.getByLabelText('Ключ TMDB'),
    main.getByLabelText('Ключ GitHub'),
  ];
  await user.click(main.getByRole('button', { name: 'Сохранить' }));
  expect(tmdb).toBeInvalid();
  expect(gh).toBeInvalid();
  await user.type(tmdb, 'key');
  await user.click(main.getByRole('button', { name: 'Сохранить' }));
  expect(tmdb).toBeValid();
  expect(gh).toBeInvalid();
  expect(services.config.get().tmdb).toBe('');
});

it('the HDRezka mirror is saved to the catalog, for every device: its host, whatever was pasted', async () => {
  const { user, services, backend } = await renderApp({ path: '/settings' });
  const main = await page();
  await user.type(
    within(main).getByLabelText('Зеркало HDRezka'),
    ' https://Rezka.ag/films/ ',
  );
  await user.click(within(main).getByRole('button', { name: 'Сохранить' }));
  expect(services.catalog.get().catalog.rezka).toBe('rezka.ag');
  expect(services.config.get()).toEqual(TEST_CFG);
  await waitFor(() => expect(backend.remote.catalog().rezka).toBe('rezka.ag'));
  expect(backend.remote.log()).toContain('rezka: rezka.ag');
});

it('a catalog that comes while the settings are open is not overwritten by their old fields', async () => {
  const { user, services } = await renderApp({ path: '/settings' });
  const main = await page();
  act(() => {
    services.catalog.change(setKinopoiskKey('key'), 'с другого устройства');
    services.catalog.change(setRezka('rezka.ag'), 'с другого устройства');
  });
  await user.click(within(main).getByRole('button', { name: 'Сохранить' }));
  expect(services.catalog.get().catalog).toMatchObject({
    kinopoisk: 'key',
    rezka: 'rezka.ag',
  });
});

it('export downloads kinoteka-<date>.json, without the Kinopoisk key', async () => {
  const { user, services } = await renderApp({ path: '/settings' });
  const main = await page();
  const { catalog } = services.catalog.get();
  act(() => services.catalog.change(setKinopoiskKey('key'), 'ключ'));
  await user.click(
    within(main).getByRole('button', { name: 'Скачать кинотеку' }),
  );
  expect(downloadText).toHaveBeenCalledTimes(1);
  const [name, text] = vi.mocked(downloadText).mock.calls[0]!;
  expect(name).toMatch(/^kinoteka-\d{4}-\d{2}-\d{2}\.json$/);
  expect(JSON.parse(text)).toEqual(catalog);
});

it('password file: the mismatch message, then access.json that opens with the new password', async () => {
  const { user } = await renderApp({ path: '/settings' });
  const main = await page();
  const form = within(main).getByRole('form', {
    name: 'Вход с других устройств',
  });
  await user.type(
    within(form).getByLabelText('Новый пароль'),
    'длинный-пароль-1',
  );
  await user.type(
    within(form).getByLabelText('Пароль ещё раз'),
    'длинный-пароль-2',
  );
  await user.click(
    within(form).getByRole('button', { name: 'Скачать файл входа' }),
  );
  expect(within(form).getByText('Пароли разные')).toBeVisible();
  expect(downloadText).not.toHaveBeenCalled();
  await user.clear(within(form).getByLabelText('Пароль ещё раз'));
  await user.type(
    within(form).getByLabelText('Пароль ещё раз'),
    'длинный-пароль-1',
  );
  await user.click(
    within(form).getByRole('button', { name: 'Скачать файл входа' }),
  );
  expect(
    await within(form).findByText(
      /^Файл access.json скачан/,
      {},
      { timeout: 5000 },
    ),
  ).toBeVisible();
  const [name, text] = vi.mocked(downloadText).mock.calls[0]!;
  expect(name).toBe('access.json');
  expect(text.endsWith('\n')).toBe(true);
  const box = JSON.parse(text) as SealedBox;
  expect(await unseal('длинный-пароль-1', box)).toEqual(TEST_CFG);
});

it('the password file that could not be made says so', async () => {
  vi.spyOn(crypto.subtle, 'encrypt').mockRejectedValue(new Error('x'));
  const { user } = await renderApp({ path: '/settings' });
  const main = await page();
  await user.type(
    within(main).getByLabelText('Новый пароль'),
    'длинный-пароль',
  );
  await user.type(
    within(main).getByLabelText('Пароль ещё раз'),
    'длинный-пароль{Enter}',
  );
  expect(
    await within(main).findByText(/^Файл не получился/, {}, { timeout: 5000 }),
  ).toBeVisible();
});

it('logout needs two clicks and clears keys, catalog, the TMDB cache and the copy of follow.json', async () => {
  const { user, services } = await renderApp({ path: '/settings' });
  const clear = vi.spyOn(services, 'clearCache');
  await services.followDisk.write({ sha: 's', checked: Date.now(), text: '' });
  const followed = () =>
    services.queryClient.getQueryCache().findAll({ queryKey: ['follow'] });
  await waitFor(() => expect(followed()).not.toEqual([]));
  const main = await page();
  await user.click(
    within(main).getByRole('button', { name: 'Выйти на этом устройстве' }),
  );
  expect(services.config.get().gh).toBe(TEST_CFG.gh);
  await user.click(within(main).getByRole('button', { name: 'Точно выйти?' }));
  expect(services.config.get()).toEqual({
    tmdb: '',
    gh: '',
    repo: TEST_CFG.repo,
  });
  expect(services.catalog.get().catalog.items).toEqual([]);
  expect(clear).toHaveBeenCalledTimes(1);
  await waitFor(async () =>
    expect(await services.followDisk.read()).toBeUndefined(),
  );
  expect(followed().filter((q) => q.queryKey[1] === TEST_CFG.repo)).toEqual([]);
  expect(await screen.findByRole('form', { name: 'Вход' })).toBeVisible();
});

it('logout takes «Отменить» of a toast away: there is no catalog to undo in', async () => {
  const { user, services } = await renderApp({ path: '/settings' });
  const main = within(await page());
  act(() => services.notify('Тега нет', { undo: () => {} }));
  await user.click(
    main.getByRole('button', { name: 'Выйти на этом устройстве' }),
  );
  await user.click(main.getByRole('button', { name: 'Точно выйти?' }));
  expect(services.toasts.get()?.done).toBe(true);
});

it('logout opens the login even when the step before is the settings too', async () => {
  const { user, router } = await renderApp({
    path: '/settings',
    beneath: ['/later', '/settings'],
  });
  const main = await page();
  await user.click(
    within(main).getByRole('button', { name: 'Выйти на этом устройстве' }),
  );
  await user.click(within(main).getByRole('button', { name: 'Точно выйти?' }));
  expect(await screen.findByRole('form', { name: 'Вход' })).toBeVisible();
  expect(router.state.location.pathname).toBe('/');
});
