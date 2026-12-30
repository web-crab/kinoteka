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
  expect(screen.getByRole('alert')).toHaveTextContent('2 записи');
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

it('a choice nothing in the tag fits says so and shows all of it, in the same order, at one press', async () => {
  // Тип и порядок пришли с прошлого списка, а сериалов в этом теге нет.
  const app = await renderApp({ path: `${FRIENDS}?kind=series&by=year` });
  expect(cards()).toHaveLength(0);
  await app.user.click(screen.getByRole('link', { name: 'Показать все 2' }));
  await waitFor(() => expect(cards()).toHaveLength(2));
  expect(place(app)).toEqual({ path: FRIENDS, search: { by: 'year' } });
  expect(app.router.state.location.state.__TSR_index).toBe(0);
  // Нажатое исчезло: фокус у типа, который теперь открыт.
  expect(screen.getByRole('tab', { name: /^Всё/ })).toHaveFocus();
});

it('a deleted tag comes back from the notice, with its titles and its place', async () => {
  const app = await renderApp({ path: FRIENDS, beneath: ['/liked'] });
  const { tags } = saved(app);
  await choose(app, DELETE);
  await press(app.user, 'Удалить');
  await waitFor(() => expect(saved(app).tags).not.toContain('с друзьями'));
  await press(app.user, 'Отменить');
  expect(saved(app).tags).toEqual(tags);
  expect(tagsOf(app, 'movie:129')).toEqual(['с друзьями']);
  // Второй раз отменять нечего.
  expect(screen.queryByRole('button', { name: 'Отменить' })).toBeNull();
  await waitFor(() =>
    expect(app.backend.remote.log()).toContain('undo delete #с друзьями'),
  );
});

it('merged tags part again from the notice', async () => {
  const app = await renderApp({ path: FRIENDS });
  const { tags } = saved(app);
  await rename(app, 'Пересмотреть');
  await press(app.user, 'Объединить');
  await waitFor(() => expect(saved(app).tags).not.toContain('с друзьями'));
  await press(app.user, 'Отменить');
  expect(saved(app).tags).toEqual(tags);
  expect(tagsOf(app, 'movie:129')).toEqual(['с друзьями']);
});
