import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DEFAULT_REPO } from '../../shared/domain/labels';
import { unseal, type SealedBox } from '../../shared/crypto/seal';
import { downloadText } from '../../shared/lib/download';
import { TmdbError, type TmdbClient } from '../../shared/tmdb/client';
import { renderApp, TEST_CFG } from '../../test/renderApp';
import { seeEverything } from '../../test/seeAll';

/** Arcane's card, as a screen reader hears it. */
const ARCANE =
  'Аркейн 2021–2024, 2 сез., 18 сер. Боевик, приключения рейтинг 9.0 № 3 в топе';

vi.mock('../../shared/lib/download', () => ({ downloadText: vi.fn() }));

beforeEach(() => vi.mocked(downloadText).mockClear());
afterEach(() => vi.restoreAllMocks());

const page = async () => {
  await screen.findByRole('heading', { name: 'Настройки' });
  // Without a GitHub token the login opens too: the settings by their name.
  return screen.getByRole('dialog', { name: 'Настройки' });
};

it('shows the keys of this device', async () => {
  await renderApp({ path: '/settings' });
  const dialog = await page();
  expect(within(dialog).getByLabelText('Ключ TMDB')).toHaveValue(TEST_CFG.tmdb);
  expect(within(dialog).getByLabelText('Ключ OMDb')).toHaveValue(TEST_CFG.omdb);
  expect(within(dialog).getByLabelText('Токен GitHub')).toHaveValue(
    TEST_CFG.gh,
  );
  expect(within(dialog).getByLabelText('Репозиторий с данными')).toHaveValue(
    TEST_CFG.repo,
  );
});

it('saving a new TMDB key runs a failed search again, with the new key', async () => {
  const { user, backend } = await renderApp();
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
  expect(await screen.findByText('TMDB не принял ключ')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Настройки' }));
  const dialog = await page();
  const key = within(dialog).getByLabelText('Ключ TMDB');
  await user.clear(key);
  await user.type(key, 'new-tmdb-key');
  await user.click(within(dialog).getByRole('button', { name: 'Сохранить' }));
  expect(
    await screen.findByRole('link', { name: /^Матрица: Перезагрузка/ }),
  ).toBeVisible();
  expect(screen.queryByText('TMDB не принял ключ')).toBeNull();
});

it("saving an OMDb key: a series' card on screen gets its Emmy at once", async () => {
  seeEverything();
  const { user } = await renderApp({
    view: { st: 'liked' },
    cfg: { omdb: '' },
  });
  const main = () => screen.getByRole('main');
  expect(
    await within(main()).findByRole('link', {
      name: ARCANE,
    }),
  ).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Настройки' }));
  const dialog = await page();
  await user.type(within(dialog).getByLabelText('Ключ OMDb'), 'new-omdb-key');
  await user.click(within(dialog).getByRole('button', { name: 'Сохранить' }));
  expect(
    await within(main()).findByRole('link', {
      name: `${ARCANE} 8 «Эмми»`,
    }),
  ).toBeVisible();
});

it('save trims the values and falls back to the default repo', async () => {
  const { user, services, router } = await renderApp({ path: '/settings' });
  const dialog = await page();
  const tmdb = within(dialog).getByLabelText('Ключ TMDB');
  await user.clear(tmdb);
  await user.type(tmdb, '  new-tmdb  ');
  const omdb = within(dialog).getByLabelText('Ключ OMDb');
  await user.clear(omdb);
  await user.type(omdb, ' new-omdb ');
  await user.clear(within(dialog).getByLabelText('Репозиторий с данными'));
  await user.click(within(dialog).getByRole('button', { name: 'Сохранить' }));
  expect(services.config.get()).toEqual({
    tmdb: 'new-tmdb',
    gh: TEST_CFG.gh,
    repo: DEFAULT_REPO,
    omdb: 'new-omdb',
  });
  expect(await screen.findByText('Сохранено')).toBeVisible();
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
});

it('the HDRezka mirror is saved to the catalog, for every device: its host, whatever was pasted', async () => {
  const { user, services, backend } = await renderApp({ path: '/settings' });
  const dialog = await page();
  await user.type(
    within(dialog).getByLabelText('Зеркало HDRezka'),
    ' https://Rezka.ag/films/ ',
  );
  await user.click(within(dialog).getByRole('button', { name: 'Сохранить' }));
  expect(services.catalog.get().catalog.rezka).toBe('rezka.ag');
  expect(services.config.get()).toEqual(TEST_CFG);
  await waitFor(() => expect(backend.remote.catalog().rezka).toBe('rezka.ag'));
  expect(backend.remote.log()).toContain('rezka: rezka.ag');
});

it('export downloads kinoteka-<date>.json', async () => {
  const { user, services } = await renderApp({ path: '/settings' });
  const dialog = await page();
  await user.click(
    within(dialog).getByRole('button', { name: 'Скачать кинотеку' }),
  );
  expect(downloadText).toHaveBeenCalledTimes(1);
  const [name, text] = vi.mocked(downloadText).mock.calls[0]!;
  expect(name).toMatch(/^kinoteka-\d{4}-\d{2}-\d{2}\.json$/);
  expect(JSON.parse(text)).toEqual(services.catalog.get().catalog);
});

it('«Теги» opens the tag manager one sheet deeper', async () => {
  const { user, router } = await renderApp({
    path: '/settings',
    beneath: ['/'],
  });
  const dialog = await page();
  await user.click(within(dialog).getByRole('button', { name: 'Теги' }));
  await waitFor(() => expect(router.state.location.pathname).toBe('/tags'));
  expect(router.state.location.state.__TSR_index).toBe(2);
  await user.click(await screen.findByRole('button', { name: 'Закрыть' }));
  await waitFor(() => expect(router.state.location.pathname).toBe('/settings'));
});

it('password file: the mismatch message, then access.json that opens with the new password', async () => {
  const { user } = await renderApp({ path: '/settings' });
  const dialog = await page();
  const form = within(dialog).getByRole('form', {
    name: 'Пароль для входа с других устройств',
  });
  await user.type(
    within(form).getByLabelText('Новый пароль'),
    'длинный-пароль-1',
  );
  await user.type(within(form).getByLabelText('Ещё раз'), 'длинный-пароль-2');
  await user.click(
    within(form).getByRole('button', { name: 'Создать файл входа' }),
  );
  expect(within(form).getByText('Пароли не совпадают')).toBeVisible();
  expect(downloadText).not.toHaveBeenCalled();
  await user.clear(within(form).getByLabelText('Ещё раз'));
  await user.type(within(form).getByLabelText('Ещё раз'), 'длинный-пароль-1');
  await user.click(
    within(form).getByRole('button', { name: 'Создать файл входа' }),
  );
  expect(
    await within(form).findByText(
      'Файл access.json скачан. Выложите его рядом с сайтом — после этого на новых устройствах будет спрашиваться только пароль.',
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

it('the password file form needs both keys', async () => {
  await renderApp({ path: '/settings', cfg: { gh: '' } });
  await page();
  expect(
    screen.queryByRole('form', { name: 'Пароль для входа с других устройств' }),
  ).toBeNull();
  expect(
    screen.queryByRole('button', { name: 'Выйти на этом устройстве' }),
  ).toBeNull();
});

it('logout needs two clicks and clears keys, catalog and the TMDB cache', async () => {
  const { user, services } = await renderApp({ path: '/settings' });
  const clear = vi.spyOn(services, 'clearTmdbCache');
  const dialog = await page();
  await user.click(
    within(dialog).getByRole('button', { name: 'Выйти на этом устройстве' }),
  );
  expect(services.config.get().gh).toBe(TEST_CFG.gh);
  await user.click(
    within(dialog).getByRole('button', { name: 'Точно выйти?' }),
  );
  expect(services.config.get()).toEqual({
    tmdb: '',
    gh: '',
    repo: TEST_CFG.repo,
    omdb: '',
  });
  expect(services.catalog.get().catalog.items).toEqual([]);
  expect(services.catalog.get().sha).toBeNull();
  expect(clear).toHaveBeenCalledTimes(1);
  expect(await screen.findByText('Вы вышли')).toBeVisible();
  expect(await screen.findByRole('dialog', { name: 'Вход' })).toBeVisible();
});
