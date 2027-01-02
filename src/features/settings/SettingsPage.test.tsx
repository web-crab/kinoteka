import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createServices } from '../../app/services';
import { setKinopoiskKey } from '../../shared/domain/kinopoisk';
import { setRezka } from '../../shared/domain/rezka';
import { unseal, type SealedBox } from '../../shared/crypto/seal';
import { downloadText } from '../../shared/lib/download';
import { GithubError, type GithubClient } from '../../shared/github/client';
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
  const old = backend.tmdb(TEST_CFG);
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
  expect(await screen.findByText('Сохранено')).toBeVisible();
  expect(services.config.get()).toEqual({ ...TEST_CFG, tmdb: 'new-tmdb' });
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

it('a refused key is not saved: the words stand at its field, and the page stays', async () => {
  const { user, services, backend, router } = await renderApp({
    path: '/settings',
  });
  const refused: TmdbClient = {
    ...backend.tmdb(TEST_CFG),
    trending: () => Promise.reject(new TmdbError(401, 'TMDB не принял ключ')),
  };
  vi.spyOn(backend, 'tmdb').mockReturnValue(refused);
  const key = within(await page()).getByLabelText('Ключ TMDB');
  await user.clear(key);
  await user.type(key, 'wrong{Enter}');
  expect(await screen.findByText(/^Ключ не подошёл/)).toBeVisible();
  expect(key).toHaveFocus();
  expect(services.config.get()).toEqual(TEST_CFG);
  expect(router.state.location.pathname).toBe('/settings');
});

it('one refused key corrected: the words at the other stay, and the focus is not taken away', async () => {
  const { user } = await renderApp({ path: '/settings' });
  const main = within(await page());
  const tmdb = main.getByLabelText('Ключ TMDB');
  const gh = main.getByLabelText('Ключ GitHub');
  await user.type(tmdb, '…');
  await user.type(gh, '…{Enter}');
  expect(await screen.findAllByText(/^Ключ не подошёл/)).toHaveLength(2);
  expect(tmdb).toHaveFocus();
  await user.type(gh, 'а');
  expect(gh).toHaveFocus();
  expect(screen.getAllByText(/^Ключ не подошёл/)).toHaveLength(1);
  expect(tmdb).toBeInvalid();
});

it('a key cut by the page it was copied from («…») is not saved', async () => {
  const { user, services } = await renderApp({ path: '/settings' });
  const key = within(await page()).getByLabelText('Ключ GitHub');
  await user.type(key, '…{Enter}');
  expect(await screen.findByText(/^Ключ не подошёл/)).toBeVisible();
  expect(services.config.get()).toEqual(TEST_CFG);
});

it('left the settings while the keys are being checked: the refusal is told there', async () => {
  const { user, services, backend } = await renderApp({ path: '/settings' });
  const answer =
    Promise.withResolvers<Awaited<ReturnType<TmdbClient['trending']>>>();
  vi.spyOn(backend, 'tmdb').mockReturnValue({
    ...backend.tmdb(TEST_CFG),
    trending: () => answer.promise,
  });
  await user.type(
    within(await page()).getByLabelText('Ключ TMDB'),
    '-new{Enter}',
  );
  await user.click(screen.getByRole('link', { name: /^Напотом/ }));
  await act(async () => answer.reject(new TmdbError(401, 'нет')));
  expect(await screen.findByText(/^Ключ не подошёл/)).toBeVisible();
  expect(services.config.get()).toEqual(TEST_CFG);
});

it('a GitHub key without access to the repo is not saved: the words stand at its field', async () => {
  const { user, services, backend } = await renderApp({ path: '/settings' });
  const lost: GithubClient = {
    ...backend.github(TEST_CFG),
    pull: () => Promise.reject(new GithubError(404, 'GitHub: ошибка 404')),
  };
  vi.spyOn(backend, 'github').mockReturnValue(lost);
  const key = within(await page()).getByLabelText('Ключ GitHub');
  await user.type(key, '-other{Enter}');
  expect(await screen.findByText(/^Ключ не подошёл/)).toBeVisible();
  expect(key).toHaveFocus();
  expect(services.config.get()).toEqual(TEST_CFG);
});

it('a key nobody touched is not checked: an expired one does not hold back the mirror', async () => {
  const { user, services, backend } = await renderApp({ path: '/settings' });
  const expired: TmdbClient = {
    ...backend.tmdb(TEST_CFG),
    trending: () => Promise.reject(new TmdbError(401, 'TMDB не принял ключ')),
  };
  vi.spyOn(backend, 'tmdb').mockReturnValue(expired);
  await user.type(
    within(await page()).getByLabelText('Зеркало HDRezka'),
    'rezka.ag{Enter}',
  );
  await waitFor(() =>
    expect(services.catalog.get().catalog.rezka).toBe('rezka.ag'),
  );
});

it('logged out while the keys are being checked, the device stays without them', async () => {
  const { user, services, backend } = await renderApp({ path: '/settings' });
  const answer =
    Promise.withResolvers<Awaited<ReturnType<TmdbClient['trending']>>>();
  const slow: TmdbClient = {
    ...backend.tmdb(TEST_CFG),
    trending: () => answer.promise,
  };
  vi.spyOn(backend, 'tmdb').mockReturnValue(slow);
  const main = await page();
  await user.type(within(main).getByLabelText('Ключ TMDB'), '-new{Enter}');
  await user.click(
    within(main).getByRole('button', { name: 'Выйти на этом устройстве' }),
  );
  await user.click(within(main).getByRole('button', { name: 'Точно выйти?' }));
  await act(async () => answer.resolve({ results: [] }));
  expect(services.config.get()).toMatchObject({ tmdb: '', gh: '' });
});

it('without the network the keys cannot be checked and are saved as typed', async () => {
  const { user, services, backend } = await renderApp({ path: '/settings' });
  const offline: TmdbClient = {
    ...backend.tmdb(TEST_CFG),
    trending: () => Promise.reject(new TmdbError(0, 'Нет связи с TMDB')),
  };
  vi.spyOn(backend, 'tmdb').mockReturnValue(offline);
  await user.type(
    within(await page()).getByLabelText('Ключ TMDB'),
    '-new{Enter}',
  );
  await waitFor(() =>
    expect(services.config.get().tmdb).toBe(`${TEST_CFG.tmdb}-new`),
  );
});

it('a mirror that is not an address does not erase the saved one', async () => {
  const { user, services } = await renderApp({ path: '/settings' });
  act(() => services.catalog.change(setRezka('rezka.ag'), 'зеркало'));
  const mirror = within(await page()).getByLabelText('Зеркало HDRezka');
  await user.clear(mirror);
  await user.type(mirror, 'резка{Enter}');
  expect(await screen.findByText(/^Не похоже на адрес/)).toBeVisible();
  expect(services.catalog.get().catalog.rezka).toBe('rezka.ag');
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

it('the password file is not made from keys that are typed but not saved', async () => {
  const { user } = await renderApp({ path: '/settings' });
  const main = await page();
  await user.type(within(main).getByLabelText('Ключ TMDB'), '-new');
  await user.type(
    within(main).getByLabelText('Новый пароль'),
    'длинный-пароль',
  );
  await user.type(
    within(main).getByLabelText('Пароль ещё раз'),
    'длинный-пароль{Enter}',
  );
  expect(
    await within(main).findByText('Сначала сохраните новые ключи'),
  ).toBeVisible();
  expect(downloadText).not.toHaveBeenCalled();
});

it('logout needs two clicks and clears keys, catalog, the TMDB cache and the copy of follow.json', async () => {
  const { user, services } = await renderApp({ path: '/settings' });
  const answer = ['tmdb', 'title', 'movie', 1];
  services.queryClient.setQueryData(answer, 'ok');
  await services.followDisk.write({ sha: 's', checked: Date.now(), text: '' });
  const followed = () =>
    services.queryClient.getQueryData(['follow', TEST_CFG.repo]);
  await waitFor(() => expect(followed()).toBeDefined());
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
  expect(services.queryClient.getQueryData(answer)).toBeUndefined();
  await waitFor(async () =>
    expect(await services.followDisk.read()).toBeUndefined(),
  );
  expect(await screen.findByRole('form', { name: 'Вход' })).toBeVisible();
  expect(followed()).toBeUndefined();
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

it('logout waits for the changes on their way: none is lost', async () => {
  const { user, services, backend } = await renderApp({ path: '/settings' });
  const github = backend.github(TEST_CFG);
  const first = Promise.withResolvers<void>();
  const sent: string[] = [];
  vi.spyOn(github, 'push').mockImplementation(async (_, __, message) => {
    sent.push(message);
    await first.promise;
    return { sha: `s${sent.length}` };
  });
  services.catalog.setRemote(github);
  act(() => {
    services.catalog.change((c) => void (c.rezka = 'a.ag'), 'первая');
    services.catalog.change((c) => void (c.rezka = 'b.ag'), 'вторая');
  });
  const main = await page();
  await user.click(
    within(main).getByRole('button', { name: 'Выйти на этом устройстве' }),
  );
  await user.click(within(main).getByRole('button', { name: 'Точно выйти?' }));
  first.resolve();
  expect(await screen.findByRole('form', { name: 'Вход' })).toBeVisible();
  expect(sent).toEqual(['первая', 'вторая']);
});

it('logout sends what another tab has not saved yet', async () => {
  const { user, storage, backend } = await renderApp({ path: '/settings' });
  const github = backend.github(TEST_CFG);
  const neighbour = createServices(backend, { storage, persist: false });
  const push = vi.spyOn(github, 'push');
  push.mockRejectedValueOnce(new GithubError(500, 'сбой'));
  neighbour.catalog.change(setRezka('a.ag'), 'из соседней');
  await neighbour.catalog.idle();
  push.mockClear();
  const main = within(await page());
  await user.click(
    main.getByRole('button', { name: 'Выйти на этом устройстве' }),
  );
  await user.click(main.getByRole('button', { name: 'Точно выйти?' }));
  expect(await screen.findByRole('form', { name: 'Вход' })).toBeVisible();
  expect(push).toHaveBeenCalledWith(
    expect.objectContaining({ rezka: 'a.ag' }),
    expect.anything(),
    'из соседней',
  );
});

it('logout also sends what another tab changed while it was waiting', async () => {
  const { user, services, storage, backend } = await renderApp({
    path: '/settings',
  });
  const github = backend.github(TEST_CFG);
  const neighbour = createServices(backend, { storage, persist: false });
  const first = Promise.withResolvers<void>();
  const saved: string[] = [];
  let failed = false;
  vi.spyOn(github, 'push').mockImplementation(async (_, __, message) => {
    if (message === 'первая') await first.promise;
    else if (!failed) {
      failed = true;
      throw new GithubError(500, 'сбой');
    }
    saved.push(message);
    return { sha: `s${saved.length}` };
  });
  act(() => services.catalog.change(setRezka('a.ag'), 'первая'));
  const main = within(await page());
  await user.click(
    main.getByRole('button', { name: 'Выйти на этом устройстве' }),
  );
  await user.click(main.getByRole('button', { name: 'Точно выйти?' }));
  neighbour.catalog.change(setRezka('b.ag'), 'из соседней');
  await waitFor(() => expect(neighbour.catalog.get().unsaved).toBe(1));
  first.resolve();
  expect(await screen.findByRole('form', { name: 'Вход' })).toBeVisible();
  expect(saved).toEqual(['первая', 'из соседней']);
});

it('logout in another tab takes the keys out of the fields here', async () => {
  const { storage } = await renderApp({ path: '/settings' });
  const main = within(await page());
  expect(main.getByLabelText('Ключ GitHub')).toHaveValue(TEST_CFG.gh);
  const empty = { ...TEST_CFG, tmdb: '', gh: '' };
  storage.setItem('kt-dev.cfg', JSON.stringify(empty));
  act(
    () =>
      void window.dispatchEvent(
        new StorageEvent('storage', { key: 'kt-dev.cfg' }),
      ),
  );
  expect(main.getByLabelText('Ключ GitHub')).toHaveValue('');
  expect(main.getByLabelText('Ключ TMDB')).toHaveValue('');
});

it('logout stays when the last changes did not get through: the second try leaves without them', async () => {
  const { user, services, backend } = await renderApp({ path: '/settings' });
  const github = backend.github(TEST_CFG);
  const answer = Promise.withResolvers<{ sha: string }>();
  vi.spyOn(github, 'push').mockReturnValue(answer.promise);
  services.catalog.setRemote(github);
  act(() => services.catalog.change(setRezka('a.ag'), 'зеркало'));
  const main = within(await page());
  const logOut = async () => {
    await user.click(
      main.getByRole('button', { name: 'Выйти на этом устройстве' }),
    );
    await user.click(main.getByRole('button', { name: 'Точно выйти?' }));
  };
  await logOut();
  await act(async () => answer.reject(new GithubError(500, 'сбой')));
  expect(
    await main.findByText('Последние правки ещё не сохранились и пропадут'),
  ).toBeVisible();
  expect(services.config.get()).toEqual(TEST_CFG);
  await logOut();
  expect(await screen.findByRole('form', { name: 'Вход' })).toBeVisible();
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
