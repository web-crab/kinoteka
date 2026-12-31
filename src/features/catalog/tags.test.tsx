import { act, screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { cards, renderApp } from '../../test/renderApp';

type App = Awaited<ReturnType<typeof renderApp>>;

const FRIENDS = '/tag/с друзьями';
// Подписи, по которым тесты находят кнопки и поле.
const NEW = 'Новый тег';
const EDIT = 'Изменить тег';
const DELETE = 'Удалить тег';
const field = () => screen.getByRole('textbox', { name: 'Название тега' });
const press = (user: App['user'], name: string) =>
  user.click(screen.getByRole('button', { name }));
const place = ({ router }: App) => ({
  path: decodeURI(router.state.location.pathname),
  search: router.state.location.search,
});
const saved = ({ services }: App) => services.catalog.get().catalog;
const tagsOf = (app: App, id: string) =>
  saved(app).items.find((i) => i.id === id)?.tags;

/** Меню «⋯» у названия списка тега. */
async function choose(app: App, name: string) {
  await press(app.user, EDIT);
  await press(app.user, name);
}

async function rename(app: App, to: string) {
  await choose(app, 'Переименовать');
  await app.user.clear(field());
  await app.user.type(field(), to);
  await press(app.user, 'Сохранить');
}

it('a name the catalog has, in any case, opens that tag and makes none', async () => {
  const app = await renderApp();
  await press(app.user, NEW);
  await app.user.type(field(), 'С Друзьями{Enter}');
  await waitFor(() => expect(place(app).path).toBe(FRIENDS));
  expect(app.services.catalog.busy()).toBe(false);
});

it('Esc takes the field away and makes nothing', async () => {
  const app = await renderApp();
  await press(app.user, NEW);
  await app.user.type(field(), 'черн{Escape}');
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(app.services.catalog.busy()).toBe(false);
});

it('a rename keeps the titles, the place in the column and the list open, its address replaced', async () => {
  const app = await renderApp({ path: `${FRIENDS}?by=year` });
  await rename(app, 'Компания');
  expect(saved(app).tags).toEqual(['пересмотреть', 'Компания', 'однажды']);
  expect(tagsOf(app, 'movie:129')).toEqual(['Компания']);
  await waitFor(() =>
    expect(place(app)).toEqual({
      path: '/tag/Компания',
      search: { by: 'year' },
    }),
  );
  expect(screen.getByRole('heading', { name: 'Компания 2' })).toBeVisible();
  expect(cards()).toHaveLength(2);
  expect(app.router.state.location.state.__TSR_index).toBe(0);
  expect(screen.getByRole('button', { name: EDIT })).toHaveFocus();
});

it('a rename into another tag asks before it merges them; another name forgets the question', async () => {
  const app = await renderApp({ path: FRIENDS });
  await rename(app, ' #Пересмотреть ');
  // Ещё ничего не сохранено: вопрос.
  expect(app.services.catalog.busy()).toBe(false);
  // Нажатая кнопка уступила место вопросу: фокус не пропал, второе нажатие объединит.
  expect(screen.getByRole('button', { name: 'Объединить' })).toHaveFocus();
  await app.user.type(field(), '!');
  expect(screen.queryByRole('button', { name: 'Объединить' })).toBeNull();
  await app.user.type(field(), '{Backspace}');
  await press(app.user, 'Сохранить');
  await press(app.user, 'Объединить');
  expect(saved(app).tags).toEqual(['пересмотреть', 'однажды']);
  expect(tagsOf(app, 'movie:550')).toEqual(['пересмотреть']);
  await waitFor(() => expect(place(app).path).toBe('/tag/пересмотреть'));
  await waitFor(() =>
    expect(app.backend.remote.log()).toContain(
      'rename #с друзьями → #пересмотреть',
    ),
  );
});

it('an untouched or empty name saves nothing', async () => {
  const app = await renderApp({ path: FRIENDS });
  await choose(app, 'Переименовать');
  // Показано с заглавной буквы, хранится как ввели: это не правка.
  expect(field()).toHaveValue('С друзьями');
  await press(app.user, 'Сохранить');
  expect(screen.queryByRole('textbox')).toBeNull();
  await rename(app, ' # ');
  expect(app.services.catalog.busy()).toBe(false);
  expect(saved(app).tags).toContain('с друзьями');
});

it('a deletion asks first, leaves the titles in the catalog and goes one step back', async () => {
  const app = await renderApp({ path: FRIENDS, beneath: ['/liked'] });
  const before = saved(app).items.length;
  await choose(app, DELETE);
  const ask = () => screen.queryByRole('group', { name: DELETE });
  expect(ask()).toBeVisible();
  await press(app.user, 'Отмена');
  expect(ask()).toBeNull();
  expect(app.services.catalog.busy()).toBe(false);

  await choose(app, DELETE);
  await app.user.click(within(ask()!).getByRole('button', { name: 'Удалить' }));
  await waitFor(() => expect(place(app).path).toBe('/liked'));
  expect(saved(app).tags).toEqual(['пересмотреть', 'однажды']);
  expect(saved(app).items).toHaveLength(before);
  expect(saved(app).items.some((i) => i.tags?.includes('с друзьями'))).toBe(
    false,
  );
  await waitFor(() =>
    expect(app.backend.remote.log()).toContain('delete #с друзьями'),
  );
});

it('the question of a deletion stands in the menu and starts at «Отмена»; Esc or a click past it forgets it', async () => {
  const app = await renderApp({ path: FRIENDS });
  const question = () => screen.queryByRole('group', { name: DELETE });
  await choose(app, DELETE);
  expect(screen.getByRole('button', { name: 'Отмена' })).toHaveFocus();
  await app.user.keyboard('{Escape}');
  expect(question()).toBeNull();
  await waitFor(() =>
    expect(screen.getByRole('button', { name: EDIT })).toHaveFocus(),
  );

  // Открытое снова меню начинает с пунктов.
  await choose(app, DELETE);
  expect(question()).toBeVisible();
  // Мимо меню: страница под ним не нажимается, и щелчок достаётся документу.
  await app.user.click(document.documentElement);
  expect(question()).toBeNull();
  await press(app.user, EDIT);
  expect(question()).toBeNull();
  expect(screen.getByRole('button', { name: DELETE })).toBeVisible();
  expect(app.services.catalog.busy()).toBe(false);
  expect(saved(app).tags).toContain('с друзьями');
});

it('a deletion and a merge can be taken back', async () => {
  const app = await renderApp({ path: FRIENDS, beneath: ['/liked'] });
  const before = saved(app);
  await choose(app, DELETE);
  await press(app.user, 'Удалить');
  await app.user.click(await screen.findByRole('button', { name: 'Отменить' }));
  expect(saved(app)).toEqual(before);

  await act(() =>
    app.router.navigate({ to: '/tag/$tag', params: { tag: 'с друзьями' } }),
  );
  await rename(app, 'пересмотреть');
  await press(app.user, 'Объединить');
  await waitFor(() => expect(saved(app).tags).not.toContain('с друзьями'));
  await app.user.click(await screen.findByRole('button', { name: 'Отменить' }));
  expect(saved(app)).toEqual(before);
});

it('a deletion on a direct link leads home', async () => {
  const app = await renderApp({ path: FRIENDS });
  await choose(app, DELETE);
  await press(app.user, 'Удалить');
  await waitFor(() => expect(place(app).path).toBe('/'));
  expect(saved(app).tags).not.toContain('с друзьями');
});

it('the address of a tag the catalog has not says so and has nothing to change', async () => {
  await renderApp({ path: '/tag/нет такого' });
  expect(await screen.findByText('Такого тега нет')).toBeVisible();
  expect(screen.queryByRole('button', { name: EDIT })).toBeNull();
});

it('a deleted tag asks nothing on its old step', async () => {
  const app = await renderApp({ path: FRIENDS, beneath: ['/liked'] });
  await choose(app, DELETE);
  await press(app.user, 'Удалить');
  await waitFor(() => expect(place(app).path).toBe('/liked'));
  await waitFor(() => expect(saved(app).tags).not.toContain('с друзьями'));
  act(() => app.router.history.forward());
  expect(await screen.findByText('Такого тега нет')).toBeVisible();
  expect(screen.queryByRole('group', { name: DELETE })).toBeNull();
});

it('a renamed tag is never shown as a missing one on the way', async () => {
  const app = await renderApp({ path: FRIENDS });
  let missing = 0;
  const watch = new MutationObserver(() => {
    if (screen.queryByText('Такого тега нет')) missing++;
  });
  watch.observe(document.body, { childList: true, subtree: true });
  await rename(app, 'Компания');
  await waitFor(() => expect(place(app).path).toBe('/tag/Компания'));
  await waitFor(() => expect(saved(app).tags).toContain('Компания'));
  watch.disconnect();
  expect(missing).toBe(0);
});
