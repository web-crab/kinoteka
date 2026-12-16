# Страница поиска с историей — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** нажатие на «Поиск» открывает страницу поиска — отдельный шаг истории браузера с 6 последними запросами и 5 последними открытыми из поиска тайтлами, которые хранятся в браузере.

**Architecture:**
- Правила истории — чистый модуль `src/shared/domain/recent.ts`; стор `recent` в `services` пишется в `kv` под ключом `recent`, как `cfg` и `view`.
- «В поиске» — это флаг `search: true` в `history.state`: его кладёт шаг `/search`, и его наследуют окна, открытые поверх поиска. Поэтому «Назад», закрытие окна и перезагрузка окна работают сами, без своего слушателя.
- Запрос по-прежнему живёт в `Shell` (`App.tsx`) и стирается, когда флаг пропадает. Пустой запрос в поиске показывает `SearchHome`, непустой — `SearchResults`, как сейчас.

**Tech Stack:** React 19 + React Compiler, wouter (`useLocation`, `useHistoryState`), Tailwind 4, lucide-react, Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-16-search-page-design.md`

## Global Constraints

- Тексты интерфейса дословно:
  - заголовок «Поиск»;
  - кнопка «Очистить» с `aria-label="Очистить историю"`;
  - подсказка «Здесь появятся недавние запросы и то, что вы открывали»;
  - крестик у запроса: `aria-label="Удалить запрос «<текст>»"`.
- Хранится не больше 6 запросов (`MAX_QUERIES = 6`) и 5 тайтлов (`MAX_TITLES = 5`), новые сверху.
- Ключ хранения `recent`: на сайте это `kt.recent`, в тестовом режиме `kt-dev.recent`. В GitHub ничего не пишется.
- Адрес страницы поиска — `/search`. Перезагрузка на `/search` открывает список.
- Иконки lucide, `strokeWidth={2.2}`. Цвета только из палитры проекта (`mauve-*`, `accent`); конфиг Tailwind не трогаем.
- Тесты и e2e ходят только в фейковый бэкенд: никаких `api.github.com` и `api.themoviedb.org`.
- Репозиторий публичный: в коде, тестах и коммитах нет личных данных.
- Коммиты на русском, в конце `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Ветка `react`, ворктри `/Users/webcrab/Claude/kinoteka-react`.
- После каждой задачи `npm run check` зелёный.

## Review Focus

1. Два быстрых нажатия на поле или быстрый набор не должны класть два шага `/search`: одно «Назад» выводит из поиска. Тест — в задаче 2 («a second enter does nothing»).
2. Битое, чужое или огромное значение `kt.recent` читается как пустая или обрезанная история и ничего не ломает. Тест — в задаче 1 («readRecent …»).
3. Тайтл открыли из TMDB, потом добавили в список — на странице поиска у него плашка этого списка. Тест — в задаче 3 («the last five titles …»).
4. Перезагрузка на тайтле, открытом из поиска, и «Закрыть» ведут на страницу поиска, а не с сайта. Тест — e2e в задаче 4.
5. Длинный запрос остаётся в одну строку (обрезается), его крестик доступен. Тест — e2e в задаче 4 (высота строки 40 px).

---

### Task 1: Правила истории и её хранение

**Files:**
- Create: `src/shared/domain/recent.ts`
- Create: `src/shared/domain/recent.test.ts`
- Modify: `src/app/services.ts`, `src/app/context.tsx`
- Test: `src/app/services.test.ts`

**Interfaces:**
- Consumes: `normalize(s)` из `src/shared/domain/filters.ts` (нижний регистр, «ё» → «е»); `Item`, `Kind` из `types.ts`; `KIND_NAMES` из `labels.ts`; `createStore`, `persistTo` из `store.ts`.
- Produces:
  - `interface Recent { queries: string[]; titles: Item[] }`;
  - `EMPTY_RECENT: Recent`, `MAX_QUERIES = 6`, `MAX_TITLES = 5`;
  - `addQuery(r: Recent, q: string): Recent`;
  - `removeQuery(r: Recent, q: string): Recent`;
  - `addTitle(r: Recent, item: Item): Recent`;
  - `readRecent(raw: unknown): Recent`;
  - `Services.recent: Store<Recent>`;
  - `useRecent(): [Recent, (next: Recent | ((prev: Recent) => Recent)) => void]` в `context.tsx`.

- [ ] **Step 1: Write the failing tests** в `recent.test.ts`. Тайтл для тестов `matrix` — `Item` Матрицы, как в `nav.test.tsx`, но с `poster: '/m.jpg'`, `status: 'liked'`, `tags: ['x']`, `rating: 8.2`, `added`, `updated`, `overview: 'текст'`. `snapshotOfMatrix` — ожидаемый снимок из теста `addTitle … snapshot` ниже.

```ts
it('addQuery trims, puts the newest first and keeps six', () => {
  let r = EMPTY_RECENT;
  for (const q of ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', ' a7 ']) r = addQuery(r, q);
  expect(r.queries).toEqual(['a7', 'a6', 'a5', 'a4', 'a3', 'a2']);
});
it('addQuery ignores a blank query', () => {
  expect(addQuery(EMPTY_RECENT, '   ')).toBe(EMPTY_RECENT);
});
it('addQuery raises a repeat, ignoring case and ё, in its newest spelling', () => {
  const r = addQuery(addQuery(addQuery(EMPTY_RECENT, 'Ёлки'), 'нолан'), 'елки');
  expect(r.queries).toEqual(['елки', 'нолан']);
});
it('removeQuery removes only that query', () => {
  const r = addQuery(addQuery(EMPTY_RECENT, 'нолан'), 'матрица');
  expect(removeQuery(r, 'нолан').queries).toEqual(['матрица']);
});
it('addTitle keeps a card snapshot without status, tags, rating or dates', () => {
  expect(addTitle(EMPTY_RECENT, matrix).titles).toEqual([
    { id: 'movie:603', tmdb: 603, media: 'movie', kind: 'film', title: 'Матрица',
      orig: 'The Matrix', year: '1999', poster: '/m.jpg', overview: '' },
  ]);
});
it('addTitle raises a repeat by id and keeps five', () => {
  const at = (n: number) => ({ ...matrix, id: `movie:${n}`, tmdb: n });
  let r = EMPTY_RECENT;
  for (const n of [1, 2, 3, 4, 5, 6]) r = addTitle(r, at(n));
  expect(r.titles.map((t) => t.tmdb)).toEqual([6, 5, 4, 3, 2]);
  r = addTitle(r, at(3));
  expect(r.titles.map((t) => t.tmdb)).toEqual([3, 6, 5, 4, 2]);
});
it('readRecent turns garbage into an empty history and clips long lists', () => {
  expect(readRecent(null)).toEqual(EMPTY_RECENT);
  expect(readRecent([1, 2])).toEqual(EMPTY_RECENT);
  expect(readRecent({ queries: 'x', titles: {} })).toEqual(EMPTY_RECENT);
  const raw = {
    queries: ['a', 2, '', 'b', 'c', 'd', 'e', 'f', 'g'],
    titles: [{ id: 'movie:1' }, { ...snapshotOfMatrix }, 'x'],
  };
  expect(readRecent(raw)).toEqual({
    queries: ['a', 'b', 'c', 'd', 'e', 'f'],
    titles: [snapshotOfMatrix],
  });
});
```

В `services.test.ts`:

```ts
it('keeps the search history under kt-dev.recent', () => {
  storage.setItem('kt-dev.recent', JSON.stringify({ queries: ['нолан'], titles: [] }));
  const services = createServices(backend, { storage, persist: false });
  expect(services.recent.get().queries).toEqual(['нолан']);
  services.recent.set((r) => addQuery(r, 'матрица'));
  expect(JSON.parse(storage.getItem('kt-dev.recent')!).queries).toEqual(['матрица', 'нолан']);
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run src/shared/domain/recent.test.ts src/app/services.test.ts`
Expected: FAIL — модуля `./recent` нет, у `services` нет `recent`.

- [ ] **Step 3: Implement `recent.ts`**
  - Запросы сравниваются по `normalize(q.trim())`.
  - Снимок тайтла — ровно поля `id, tmdb, media, kind, title, orig, year, poster`, плюс `overview: ''`.
  - `readRecent` берёт запросы — непустые строки. Тайтлы берёт только с `id` и `title` строками, `tmdb` числом, `media` равным `'movie'` или `'tv'` и `kind` из ключей `KIND_NAMES`; от них оставляет снимок. Обрезает до 6 и 5.

- [ ] **Step 4: Wire the store**
  - В `createServices`: `recent = createStore(readRecent(kv.get('recent', null)))` и `persistTo(recent, kv, 'recent')`; поле `recent` в `Services` и в возвращаемом объекте.
  - В `context.tsx`: `useRecent()` по образцу `useViewState()`.

- [ ] **Step 5: Run the tests**

Run: `npx vitest run src/shared/domain/recent.test.ts src/app/services.test.ts`
Expected: PASS. Затем `npm run check` — зелёный.

- [ ] **Step 6: Commit**

```bash
git add src/shared/domain/recent.ts src/shared/domain/recent.test.ts src/app/services.ts src/app/services.test.ts src/app/context.tsx
git commit -m "История поиска: правила и хранение в браузере"
```

### Task 2: Поиск — шаг истории браузера

**Files:**
- Modify: `src/app/nav.ts`
- Test: `src/app/nav.test.tsx`

**Interfaces:**
- Consumes: `useLocation`, `useHistoryState` из wouter (как в `useSheetNav`).
- Produces:
  - `SheetState` получает `search?: boolean`;
  - `SEARCH_PATH = '/search'`;
  - `useSearchPlace(): { searching: boolean; enter(): void; leave(): void }`;
  - `useSheetNav().open` переносит `search` из живого `history.state` в состояние нового окна.

- [ ] **Step 1: Write the failing tests** в `nav.test.tsx`, в новом `describe('useSearchPlace')`:

```ts
it('enter pushes /search with depth 0 and the search flag', () => {
  const { result } = renderHook(() => useSearchPlace(), { wrapper });
  expect(result.current.searching).toBe(false);
  act(() => result.current.enter());
  expect(location.pathname).toBe('/kinoteka/search');
  expect(history.state).toEqual({ depth: 0, search: true });
  expect(result.current.searching).toBe(true);
});
it('a second enter does nothing', () => {
  const push = vi.spyOn(history, 'pushState');
  const { result } = renderHook(() => useSearchPlace(), { wrapper });
  act(() => { result.current.enter(); result.current.enter(); });
  expect(push).toHaveBeenCalledTimes(1);
  push.mockRestore();
});
it('a sheet opened over the search carries the flag', () => {
  history.replaceState({ depth: 0, search: true }, '', '/kinoteka/search');
  const { result } = renderHook(() => useSheetNav(), { wrapper });
  act(() => result.current.open('/movie/603', matrix));
  expect(history.state).toEqual({ depth: 1, item: matrix, search: true });
});
it('leave goes one step back from the search and does nothing elsewhere', () => {
  const back = vi.spyOn(history, 'back').mockImplementation(() => {});
  history.replaceState({ depth: 0, search: true }, '', '/kinoteka/search');
  const { result, rerender } = renderHook(() => useSearchPlace(), { wrapper });
  act(() => result.current.leave());
  expect(back).toHaveBeenCalledTimes(1);
  history.replaceState(null, '', '/kinoteka/');
  rerender();
  act(() => result.current.leave());
  expect(back).toHaveBeenCalledTimes(1);
  back.mockRestore();
});
```

В `describe('bootstrapHistory')`:

```ts
it('a reload on /search opens the list', () => {
  history.replaceState({ depth: 0, search: true }, '', '/kinoteka/search');
  bootstrapHistory('/kinoteka/');
  expect(location.pathname).toBe('/kinoteka/');
  expect(history.state).toBeNull();
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run src/app/nav.test.tsx`
Expected: FAIL — `useSearchPlace` не экспортирован, у окна нет `search`. Тест `bootstrapHistory` может пройти сразу: `/search` и сейчас не адрес окна. Это нормально, он закрепляет поведение.

- [ ] **Step 3: Implement**
  - `searching` — это `useHistoryState()?.search === true`.
  - `enter()` читает живой `history.state` (как `open`) и, если флага нет, делает `navigate(SEARCH_PATH, { state: { depth: 0, search: true } })`.
  - `leave()` при флаге в живом состоянии вызывает `history.back()`, иначе ничего не делает.
  - `open()` добавляет `search: true` в состояние, если оно есть в живом состоянии, иначе ключа нет. Тест на `{ depth: 1, item }` без поиска должен остаться зелёным.
  - Почему `leave` без запасного пути. Шаг `/search` всегда положен поверх списка. Перезагрузку на `/search` `bootstrapHistory` превращает в список. А состояния окон над поиском переживают перезагрузку вместе со своими шагами. Поэтому «замена адреса на `/`» из спеки не нужна — запиши это как Ruling.

- [ ] **Step 4: Run the tests**

Run: `npx vitest run src/app/nav.test.tsx`
Expected: PASS. Затем `npm run check` — зелёный.

- [ ] **Step 5: Commit**

```bash
git add src/app/nav.ts src/app/nav.test.tsx
git commit -m "Поиск — отдельный шаг истории браузера"
```

### Task 3: Страница поиска и запись истории

**Files:**
- Create: `src/features/catalog/SearchHome.tsx`
- Create: `src/features/catalog/SearchHome.test.tsx`
- Modify: `src/app/App.tsx`, `src/features/catalog/CatalogScreen.tsx`, `Header.tsx`, `SearchBox.tsx`, `SearchResults.tsx`, `CatalogGrid.tsx`, `TitleCard.tsx`
- Modify: `src/test/renderApp.tsx` — у `Seed` появляется `recent?: unknown`; `createTestServices` пишет его в `kt-dev.recent`
- Test: `src/features/catalog/CatalogScreen.test.tsx` (обновить тест «the search is a place like a list…»)

**Interfaces:**
- Consumes: `useRecent`, `addQuery`, `removeQuery`, `addTitle`, `EMPTY_RECENT` (задача 1); `useSearchPlace` (задача 2); `PlaceTitle`, `CatalogGrid`, `withoutTags`.
- Produces:
  - `TitleCard` и `CatalogGrid` получают `onOpen?(item: Item): void`. Он вызывается при нажатии на карточку, вместе с `nav.open`.
  - `SearchBox` получает `onEnter(): void`.
  - `SearchHome(props: { onQ(q: string): void })`.

- [ ] **Step 1: Write the failing tests** в `SearchHome.test.tsx`, через `renderApp` и `user`. `searchbox()` — поле «Поиск», `main()` — `screen.getByRole('main')`.

```ts
it('a click on the field opens the search page: «Поиск», no list pressed, no type or tags', async () => {
  // user.click(searchbox()) → location.pathname === '/kinoteka/search'
  // heading level 2 'Поиск' visible; button 'Напотом 3' aria-pressed false
  // queryByRole('group', { name: 'Тип' }) === null; no tag buttons
  // text 'Здесь появятся недавние запросы и то, что вы открывали' visible
});
it('typing from a list opens the search page with the results; type and tags come back', async () => {
  // user.type(searchbox(), 'мат') → pathname '/kinoteka/search'; region 'В каталоге' visible; group 'Тип' visible
});
it('focus alone does not open the search', async () => {
  // user.tab() until the field has focus → pathname still '/kinoteka/'
});
it('a click in the results records the query; a click on the page without a query does not', async () => {
  // click field, click main() → storage kt-dev.recent queries []
  // type 'мат', click main() → queries ['мат']
});
it('opening a result records the title and the query', async () => {
  // type 'мат', click card 'Топчик Матрица 1999 · Фильм' → recent titles[0].id 'movie:603', queries ['мат']
});
it('the last five titles show as cards with the status the catalog gives them now', async () => {
  // renderApp({ recent: { queries: [], titles: [Матрица snapshot (in the catalog as liked),
  //   { id: 'movie:13', tmdb: 13, media: 'movie', kind: 'film', title: 'Форрест Гамп', orig: 'Forrest Gump',
  //     year: '1994', poster: '', overview: '' } (not in the catalog)] } })
  // click field → region 'Недавно открытые' has buttons 'Топчик Матрица 1999 · Фильм' and 'Форрест Гамп 1994 · Фильм'
});
it('a query row puts its text in the field; its ✕ removes only it; «Очистить» clears everything', async () => {
  // seed queries ['нолан', 'матрица'], one title
  // click field; click button 'нолан' → searchbox value 'нолан', results shown
  // clear the field (button 'Очистить' of the field) → home again
  // click 'Удалить запрос «нолан»' → rows: only 'матрица'
  // click 'Очистить историю' → hint text visible, kt-dev.recent = { queries: [], titles: [] }
});
it('Back from the search returns to the list with the query and tags dropped', async () => {
  // view { st: 'liked' }; type 'мат'; click tag 'пересмотреть 1' (pressed)
  // act(() => history.back()) → await waitFor: pathname '/kinoteka/', 'Топчик 3' pressed,
  // searchbox value '', tag button 'пересмотреть 2' not pressed
});
it('closing a title opened from the search returns to the search with its query', async () => {
  // type 'мат'; click the Матрица card; click 'Закрыть' in the dialog
  // await waitFor: dialog gone, pathname '/kinoteka/search', searchbox value 'мат', region 'В каталоге' visible
});
```

В `CatalogScreen.test.tsx` тест «the search is a place like a list…» обнови под новое поведение:
- после «Очистить» в поле ты остаёшься на странице поиска: Тип и Теги скрыты, а `пересмотреть 2` там не ищи;
- после клика на «Пойдет 1» жди через `waitFor`, что поле пустое, «Пойдет 1» нажата, а адрес `/kinoteka/`.

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run src/features/catalog/SearchHome.test.tsx src/features/catalog/CatalogScreen.test.tsx`
Expected: FAIL — нет страницы поиска, заголовка «Поиск», записи в `kt-dev.recent`.

- [ ] **Step 3: Implement the place in `App.tsx` (`Shell`)**
  - `const { searching } = useSearchPlace()`. Когда `searching` становится `false`, запрос сбрасывается в `''`: это правка состояния во время рендера по предыдущему значению, не эффект — правило линтера `react-hooks/set-state-in-effect`.
  - Эффект на `searching`, пропуская первый рендер, вызывает `view.set(withoutTags)`. Он сбрасывает теги при входе в поиск и при любом выходе, «Назад» тоже.
  - Логика `changeQ` в `Header` остаётся: теги сбрасываются, когда запрос переходит между пустым и непустым.

- [ ] **Step 4: Implement the header**
  - `SearchBox`: `onClick` поля вызывает `onEnter()`. `onChange` вызывает `onQ(value)`, затем `onEnter()`.
  - `Header` берёт `const place = useSearchPlace()` и передаёт `place.enter` в `SearchBox`. `StatusTabs` получает `searching={place.searching}` вместо `q !== ''`, а `onPick` вызывает `place.leave()` (запрос сотрёт `Shell`).
  - Тип и Теги не рендерятся, когда `searching && q.trim() === ''`.

- [ ] **Step 5: Implement `SearchHome` and the main area**
  - `CatalogScreen`: при `searching` показывает `SearchResults`, если `q.trim()` не пуст, иначе `SearchHome`; без поиска — список, как сейчас.
  - У `<main>` есть `onClick`: при `searching && q.trim()` он делает `setRecent((r) => addQuery(r, q))`, где `const [, setRecent] = useRecent()`.
  - `SearchResults` передаёт обоим `CatalogGrid` `onOpen={(i) => setRecent((r) => addTitle(r, i))}`.
  - `SearchHome`, раскладка A из макета:
    - строка с `PlaceTitle name="Поиск"` (без своего `mb-5`) и кнопкой «Очистить» (`aria-label="Очистить историю"`, 14 px, semibold, `text-mauve-400`, при наведении `text-mauve-100`) — кнопка только при непустой истории; у строки `mb-5`, выравнивание по базовой линии;
    - `<ul aria-label="Недавние запросы">`: сетка, на телефоне одна колонка, на `sm:` и шире две по `minmax(0,300px)`, промежутки 2 px по вертикали и 16 px по горизонтали;
    - каждая строка — `li.group.relative`:
      - кнопка с текстом запроса: `h-10 w-full rounded-lg bg-mauve-900 hover:bg-mauve-800`, слева иконка `History` 16 px, текст 15 px semibold `text-mauve-300` с `truncate`, справа отступ под крестик;
      - поверх неё справа кнопка ✕ `size-10` с `aria-label="Удалить запрос «…»"`; на `lg:` она прозрачная, пока строку не наведут или в неё не попадёт фокус, на телефоне видна всегда;
    - ниже с `mt-10`: `<section aria-label="Недавно открытые">` с `CatalogGrid showStatus onOpen=addTitle`. Каждый тайтл показывается так, как его хранит каталог (`catalog.items.find(i => i.id === t.id) ?? t`);
    - при пустой истории под заголовком только подсказка: `m-0 text-[13px] leading-tight text-mauve-400`.

- [ ] **Step 6: Run the tests**

Run: `npx vitest run src/features/catalog/SearchHome.test.tsx src/features/catalog/CatalogScreen.test.tsx src/features/catalog/SearchResults.test.tsx`
Expected: PASS. Затем `npm run check` — зелёный.

- [ ] **Step 7: Look at it in the browser**
  - Фейковый dev-сервер 8792, компьютер 1280×800 и телефон 390×844.
  - Заголовок «Поиск» стоит на линии логотипа.
  - Строки запросов как в макете A, крестик появляется при наведении.
  - Пятёрка карточек снизу, «Назад» выводит в список.
  - После проверки сбрось размер окна.

- [ ] **Step 8: Commit**

```bash
git add src/app/App.tsx src/features/catalog src/test/renderApp.tsx
git commit -m "Страница поиска: недавние запросы и открытые тайтлы"
```

### Task 4: Проверка в браузере и финальные проверки

**Files:**
- Modify: `e2e/navigation.spec.ts`, `e2e/layout.spec.ts`

**Interfaces:**
- Consumes: всё выше; `login`, `cards`, `statusTab` из `e2e/fixtures.ts`.

- [ ] **Step 1: Write the e2e tests**
  - `navigation.spec.ts`, тест «search page: history, closing a title returns to the search, a reload keeps the history, Back leaves the search». Обе проекции.
    1. Войти. Заполнить поле запросом `'очень длинный запрос про матрицу и всё остальное'`. Дождаться заголовка второго уровня в `main` и нажать на него (не на центр `main`: там может оказаться карточка). Очистить поле кнопкой «Очистить».
    2. Строка запроса видна, высота её кнопки 40.
    3. Заполнить `форрест`, открыть «Форрест Гамп» из «Найдено в TMDB», нажать «Закрыть». Адрес `/kinoteka/search`, в поле `форрест`, регион «Найдено в TMDB» виден.
    4. Снова открыть «Форрест Гамп», `page.reload()`, дождаться заголовка «Форрест Гамп» в окне, нажать «Закрыть». Адрес `/kinoteka/search`, заголовок «Поиск» виден: запрос после перезагрузки не хранится. Регион «Недавно открытые» содержит карточку `/^Форрест Гамп/`.
    5. `page.goBack()`. Адрес `/kinoteka/`, вкладка «Напотом» нажата.
  - `layout.spec.ts`, только компьютер: после нажатия на поле у заголовка `level: 2, name: 'Поиск'` `y` и `height` совпадают с логотипом.

- [ ] **Step 2: Run them**

Run: `npm run build:e2e && npx playwright test`
Expected: все тесты зелёные в обеих проекциях, включая старые `catalog.spec.ts` и `navigation.spec.ts`.

- [ ] **Step 3: Final checks**

Run: `npm run check && npm run build && npm run size`
Expected: `check` зелёный; сборка проходит; размеры в бюджете.

- [ ] **Step 4: Commit**

```bash
git add e2e/navigation.spec.ts e2e/layout.spec.ts
git commit -m "e2e: страница поиска, история и «Назад»"
```
