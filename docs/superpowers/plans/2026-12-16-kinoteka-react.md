# Кинотека на React — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** переписать Кинотеку из одного `index.html` в проект Vite + React + TypeScript с тем же поведением и видом, офлайн-режимом, тестами на подставных данных и автопубликацией через GitHub Actions.

**Architecture:**
- Чистая логика — TypeScript-модули без React, покрытые юнит-тестами: домен, синхронизация с GitHub, шифрование, маппинг TMDB.
- Над ней два бэкенда за одним интерфейсом: `real` (fetch) и `fake` (память и фикстуры). Какой из них работает, решает `VITE_BACKEND` при старте.
- React-слой:
  - небольшие сторы на `useSyncExternalStore`;
  - TanStack Query для TMDB;
  - `wouter` для адресов страниц;
  - шторки на `<dialog>`.

**Tech Stack:**
- Vite 8, React 19 и React Compiler (через `@rolldown/plugin-babel`), TypeScript `~6.0.3`.
- Tailwind CSS 4, wouter 3, TanStack Query 5 с сохранением кеша в IndexedDB (idb-keyval).
- lucide-react, @fontsource, vite-plugin-pwa 2.
- Тесты: Vitest 5, jsdom и Testing Library; Playwright.
- ESLint 10 и Prettier.

**Spec:** `docs/superpowers/specs/2026-12-16-kinoteka-react-design.md`.
Эталон поведения, текстов и CSS — `git show e9c42f6:index.html`. Дальше он называется «старый файл»; номера строк указаны по нему.

## Global Constraints

**Рабочее окружение**
- Работа идёт в git worktree `/Users/webcrab/Claude/kinoteka-react` на ветке `react` от `main`. В `/Users/webcrab/Claude/kinoteka` ветки не переключать.
- В Bash — только буквальные абсолютные пути, без shell-переменных: `cd /Users/webcrab/Claude/kinoteka-react && …`.
- TypeScript `~6.0.3`: typescript-eslint поддерживает версии ниже 6.1. Prettier: `{"singleQuote": true}`.
- Коммиты — по-русски, последняя строка `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- До задачи 21 в `main` и на GitHub ничего не уходит, кроме пуша ветки `react` в задачах 19–20.

**Хостинг и данные**
- Base `/kinoteka/`, адрес `https://web-crab.github.io/kinoteka/`.
- Данные: `web-crab/kinoteka-data`, файл `data.json`, GitHub Contents API. Заголовки: `Authorization: Bearer <token>`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28`.
- localStorage: `kt.cfg` `{tmdb, gh, repo}`, `kt.data` `{items, tags}`, `kt.sha`, `kt.view` `{st, kd, tg}`. В режиме `fake` префикс `kt-dev.`.
- Неизвестные поля записей и каталога сохраняются при записи как есть.

**Вход и TMDB**
- `access.json` имеет вид `{v:1, kdf:"PBKDF2-SHA256-600000", salt, iv, ct}`: PBKDF2-SHA256, 600 000 итераций → AES-GCM 256, открытый текст `{tmdb, gh, repo}`.
- TMDB: `https://api.themoviedb.org/3`, `language=ru-RU`. Ключ, начинающийся с `eyJ`, передаётся заголовком `Authorization: Bearer`, иначе — параметром `api_key`.

**Интерфейс**
- Тексты — дословно из старого файла.
- Палитра:
  - фон `#16121c`, карточки `#211b29`;
  - текст `#f1ecf5`, второстепенный `#a59cb0`, линии `#342b3e`;
  - акцент `#ff5a4e`, подложка акцента `#3d1f24`;
  - статусы `#5b8cff`, `#2fbf71`, `#e0a526`, `#ff5a4e`, `#9a8fa8`.
- Шрифты: Unbounded 700, Manrope 400–700.
- Бюджет: стартовый JS не больше 120 КБ gzip, CSS не больше 15 КБ gzip.

**Безопасность**
- Dev-сервер и тесты никогда не обращаются к `api.github.com` и `api.themoviedb.org`. Настоящие ключи и пароль Claude не вводит и не выводит.
- Репозиторий публичный. В код, документы и коммиты не попадают личные данные пользователя: страна, другие проекты, почта, настоящий каталог. Фикстуры — только вымышленный каталог из известных фильмов.

## Review Focus

1. **Правка с двух устройств одновременно.** Изменение с другого устройства между `pull` и `push` не теряется. Тест — в задаче 5.
2. **Записи без необязательных полей** (`tags`, `updated`, `poster`, `year`, `orig`) **и с неизвестными полями.** Ничего не падает, сортировка и поиск работают, поля сохраняются. Тесты — в задачах 3, 5 и 11.
3. **Прямая ссылка на фильм, когда TMDB недоступен** (нет ключа, 404). Страница показывает понятный текст, а не пустоту. Тесты — в задаче 13.
4. **Старт без сети с кешированным каталогом.** Каталог виден, статус «Нет связи», интерфейс работает. Тесты — в задачах 5 и 18.
5. **Быстрый набор в поиске.** Показываются результаты последнего запроса, ответы на старые запросы не подмешиваются. Тест — в задаче 12.

---

### Task 1: Каркас проекта

**Files:**
- Create (в worktree):
  - корень: `package.json`, `vite.config.ts`, `tsconfig.json`, `eslint.config.js`, `.prettierrc`, `.gitignore`, `index.html`;
  - окружения: `.env.development`, `.env.production`, `.env.e2e`, `.env.real`, `.env.test`;
  - `src/main.tsx`, `src/index.css`, `src/vite-env.d.ts`, `src/app/Logo.tsx`;
  - тесты: `src/test/setup.ts`, `src/app/Logo.test.tsx`.
- Move: `access.json` → `deploy/access.json`; `icon.svg`, `icon-180.png`, `icon-512.png` → `public/`.
- Delete: `manifest.webmanifest` — манифест генерирует PWA-плагин в задаче 17.
- Modify: `/Users/webcrab/Claude/.claude/launch.json` — добавить запись `kinoteka-dev`.

**Interfaces — Produces:**
- npm-скрипты:
  - `dev`: `vite --port 8792 --strictPort`;
  - `dev:real`: `vite --mode real --port 8793 --strictPort`;
  - `build`: `tsc --noEmit && vite build && cp dist/index.html dist/404.html`;
  - `build:e2e`: `vite build --mode e2e --outDir dist-e2e && cp dist-e2e/index.html dist-e2e/404.html`;
  - `preview:e2e`: `vite preview --mode e2e --outDir dist-e2e --port 4173 --strictPort`;
  - `typecheck`: `tsc --noEmit`; `lint`: `eslint .`; `format`: `prettier --write .`; `test`: `vitest run`;
  - `check`: `npm run typecheck && npm run lint && npm run test`;
  - `size`: `node scripts/check-size.mjs dist`; `e2e`: `playwright test`.
- `ImportMetaEnv`: `VITE_BACKEND: 'real' | 'fake'`, `VITE_IMAGES: 'cdn' | 'local'`. Значения по режимам:

  | Режим | VITE_BACKEND | VITE_IMAGES |
  |---|---|---|
  | development | fake | cdn |
  | production | real | cdn |
  | e2e | fake | local |
  | real | real | cdn |
  | test | fake | local |

- Токены Tailwind в `@theme` (`src/index.css`):
  - цвета `bg card ink mute line acc acc2 later liked meh disliked dropped`;
  - `--font-display` — Unbounded;
  - `--font-sans` — "Manrope Variable", system-ui, sans-serif.
- `Logo()` — заголовок `h1`: «Кино» и «тека» акцентным цветом (строки 35–36, 126 старого файла).
- `src/test/setup.ts`:
  - jest-dom и `cleanup` после каждого теста;
  - заглушки `HTMLDialogElement.prototype.showModal` и `close`, которые ставят и снимают атрибут `open`;
  - `window.scrollTo` — пустая функция;
  - если в jsdom нет `crypto.subtle` — `globalThis.crypto` = `webcrypto` из `node:crypto`.

- [ ] **Step 1:** создать worktree по skill using-git-worktrees: `git -C /Users/webcrab/Claude/kinoteka worktree add /Users/webcrab/Claude/kinoteka-react -b react`.
- [ ] **Step 2:** перенести файлы (`git mv`, `git rm`). Написать `package.json`: `"private": true`, `"type": "module"`, скрипты выше.
- [ ] **Step 3:** установить зависимости. Ожидается: без ошибок peer-зависимостей.

```bash
cd /Users/webcrab/Claude/kinoteka-react && npm install react react-dom wouter @tanstack/react-query @tanstack/react-query-persist-client @tanstack/query-async-storage-persister idb-keyval lucide-react @fontsource/unbounded @fontsource-variable/manrope
```

```bash
cd /Users/webcrab/Claude/kinoteka-react && npm install -D vite @vitejs/plugin-react @rolldown/plugin-babel @babel/core @types/babel__core babel-plugin-react-compiler typescript@~6.0.3 @types/react @types/react-dom @types/node tailwindcss @tailwindcss/vite vite-plugin-pwa workbox-build workbox-window vitest jsdom @testing-library/react @testing-library/dom @testing-library/user-event @testing-library/jest-dom @playwright/test eslint @eslint/js typescript-eslint eslint-plugin-react-hooks eslint-plugin-react-refresh eslint-config-prettier globals prettier
```

- [ ] **Step 4:** конфиги.
  - `vite.config.ts` (`defineConfig` из `vitest/config`):
    - `base: '/kinoteka/'`;
    - `plugins: [react(), babel({ presets: [reactCompilerPreset()] }), tailwindcss()]`;
    - `server.fs.deny`: стандартный список Vite плюс `deploy/**` — dev-сервер не отдаёт настоящий файл входа;
    - `test: { environment: 'jsdom', setupFiles: ['src/test/setup.ts'], include: ['src/**/*.test.{ts,tsx}'] }`.
  - `tsconfig.json`:
    - `strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, `noEmit`;
    - `moduleResolution: "bundler"`, `jsx: "react-jsx"`, `types: ["vite/client", "node"]`;
    - include: `src`, `e2e`, `vite-plugins`, `*.config.ts`.
  - ESLint flat config:
    - `@eslint/js` recommended, typescript-eslint recommended;
    - react-hooks recommended (с правилами React Compiler), react-refresh для Vite;
    - eslint-config-prettier;
    - ignores: `dist`, `dist-e2e`, `playwright-report`, `test-results`.
  - `.gitignore`: `node_modules`, `dist`, `dist-e2e`, `playwright-report`, `test-results`, `.DS_Store`.
- [ ] **Step 5:** страница и стили.
  - `index.html`: мета-теги и иконки из строк 4–13 старого файла, кроме ссылки на манифест (строка 11). Пути к файлам из `public/` — от корня (`/icon.svg`), base Vite добавит сам. Плюс `<div id="root">` и `<script type="module" src="/src/main.tsx">`.
  - `src/index.css`:
    - `@import "tailwindcss"` и `@theme`;
    - base-стили из строк 18 и 22–30 старого файла; вместо `light-dark()` — токены `@theme`;
    - `html:has(dialog[open]) { overflow: hidden }`.
  - `main.tsx`: импортирует `@fontsource/unbounded/700.css`, `@fontsource-variable/manrope/wght.css` и `index.css`; пока рендерит `<Logo />`.
- [ ] **Step 6:** тест `src/app/Logo.test.tsx`:

```tsx
it('renders the logo', () => {
  render(<Logo />);
  expect(screen.getByRole('heading', { name: 'Кинотека' })).toBeInTheDocument();
});
```

- [ ] **Step 7:** `cd /Users/webcrab/Claude/kinoteka-react && npm run check` → PASS.
- [ ] **Step 8:** проверить в браузере.
  - Добавить в launch.json: `{"name":"kinoteka-dev","runtimeExecutable":"npm","runtimeArgs":["--prefix","/Users/webcrab/Claude/kinoteka-react","run","dev"],"port":8792}`.
  - `preview_start kinoteka-dev`, открыть `http://localhost:8792/kinoteka/`: логотип шрифтом Unbounded на тёмном фоне.
- [ ] **Step 9:** коммит «Каркас: Vite + React + TypeScript + Tailwind».

---

### Task 2: Доменная модель и изменения каталога

**Files:**
- Create: `src/shared/domain/types.ts`, `labels.ts`, `catalog.ts`.
- Test: `src/shared/domain/catalog.test.ts`.

**Interfaces — Produces:**

```ts
// types.ts
export type Status = 'later' | 'liked' | 'meh' | 'disliked' | 'dropped';
export type Kind = 'film' | 'series' | 'cartoon' | 'animseries';
export type KindFilter = Kind | 'all';
export type Media = 'movie' | 'tv';
export interface Item {
  id: string; tmdb: number; media: Media; kind: Kind; title: string; orig: string;
  year: string; poster: string; overview: string; status?: Status; tags?: string[];
  added?: string; updated?: string; [extra: string]: unknown;
}
export interface Catalog { items: Item[]; tags: string[]; [extra: string]: unknown }
export interface View { st: Status; kd: KindFilter; tg: string[] }
export interface Cfg { tmdb: string; gh: string; repo: string }
export type Recipe = (c: Catalog) => void;

// labels.ts
export interface StatusInfo { key: Status; name: string; color: string }
export const STATUSES: readonly StatusInfo[];   // порядок и значения — таблица «Статусы» в спеке
export function statusInfo(key: Status): StatusInfo;
export const KIND_FILTERS: readonly (readonly [KindFilter, string])[];   // строка 155 старого файла
export const KIND_NAMES: Record<Kind, string>;                          // строка 156
export const DEFAULT_REPO = 'web-crab/kinoteka-data';

// catalog.ts — рецепты повторяют строки 316–334 и 389–398 и мутируют переданный каталог
export function fix(raw: unknown): Catalog;
export function allTags(c: Catalog): string[];
export function cleanTag(input: string): string;
export function kindOf(media: Media, genreIds: readonly number[]): Kind;
export function setStatus(base: Item, status: Status, kind: Kind, now: string): Recipe;
export function setKind(id: string, kind: Kind, now: string): Recipe;
export function toggleTag(id: string, tag: string, on: boolean): Recipe;
export function addTag(id: string, tag: string): Recipe;
export function removeItem(id: string): Recipe;
export function renameTag(from: string, to: string): Recipe;
export function deleteTag(tag: string): Recipe;
export const commitMessage: {
  status(statusName: string, title: string): string;
  tag(on: boolean, tag: string, title: string): string;
  kind(title: string): string;
  remove(title: string): string;
  renameTag(from: string, to: string): string;
  deleteTag(tag: string): string;
};
```

- [ ] **Step 1:** написать падающие тесты.

```ts
expect(fix({})).toEqual({ items: [], tags: [] });
expect(fix(null)).toEqual({ items: [], tags: [] });
expect(fix({ items: [{ id: 'tv:1', media: 'tv', kind: 'cartoon' }] }).items[0]!.kind).toBe('animseries');
expect(fix({ items: [{ id: 'movie:1', media: 'movie', kind: 'cartoon' }] }).items[0]!.kind).toBe('cartoon');
expect(fix({ items: [{ id: 'movie:1', media: 'movie', kind: 'film', from: 'rezka:топчики' }], x: 1 }))
  .toMatchObject({ x: 1, items: [{ from: 'rezka:топчики' }] });
expect(allTags({ tags: ['b'], items: [{ tags: ['a', 'b'] }, {}] } as Catalog)).toEqual(['b', 'a']);
expect(cleanTag('  ##мой   тег ')).toBe('мой тег');
expect(cleanTag('я'.repeat(40))).toHaveLength(30);
expect(kindOf('movie', [16])).toBe('cartoon');
expect(kindOf('tv', [16, 35])).toBe('animseries');
expect(kindOf('tv', [18])).toBe('series');
expect(kindOf('movie', [])).toBe('film');
it('setStatus adds {...base, kind, status, added: now, updated: now} to a new title');
it('setStatus changes status, kind and updated of an existing one and keeps added');
it('toggleTag adds the tag to the end and removes it');
it('addTag puts a new tag into c.tags and moves it to the end of the item tags');
it('renameTag merges: an item with [a, b] becomes [b]; c.tags stay unique and contain b');
it('deleteTag removes the tag from c.tags and from every item; removeItem removes the item');
expect(commitMessage.status('Топчик', 'Матрица')).toBe('Топчик: Матрица');
expect(commitMessage.tag(true, 'tag', 'Матрица')).toBe('+#tag: Матрица');
expect(commitMessage.tag(false, 'tag', 'Матрица')).toBe('-#tag: Матрица');
expect(commitMessage.kind('Матрица')).toBe('kind: Матрица');
expect(commitMessage.remove('Матрица')).toBe('delete: Матрица');
expect(commitMessage.renameTag('a', 'b')).toBe('rename #a → #b');
expect(commitMessage.deleteTag('a')).toBe('delete #a');
```

- [ ] **Step 2:** `cd /Users/webcrab/Claude/kinoteka-react && npx vitest run src/shared/domain` → FAIL: модуль не найден.
- [ ] **Step 3:** реализовать модули.
- [ ] **Step 4:** тот же запуск → PASS; `npm run typecheck && npm run lint` → чисто.
- [ ] **Step 5:** коммит «Домен: типы, статусы и изменения каталога».

---

### Task 3: Фильтры, поиск по каталогу и тестовый каталог

**Files:**
- Create: `src/shared/domain/filters.ts`, `src/backend/fixtures/catalog.json`.
- Test: `src/shared/domain/filters.test.ts`.

**Interfaces:**
- Consumes: типы и `allTags` из задачи 2.
- Produces (логика — строки 251–274 старого файла):

```ts
export function normalize(s: string | undefined): string;             // нижний регистр, ё → е
export function kindMatches(item: Item, kd: KindFilter): boolean;
export function countByStatus(items: readonly Item[], kd: KindFilter): Record<Status, number>;
export interface TagFacet { tag: string; count: number; selected: boolean }
export function tagFacets(c: Catalog, view: View): TagFacet[];        // в порядке allTags: теги раздела (статус × тип) с числом; выбранные — даже при нуле
export function normalizeView(raw: unknown): View;                     // неизвестные значения → {st:'later', kd:'all', tg:[]}
export function pruneView(view: View, c: Catalog): View;               // убирает из tg удалённые теги
export function renameInView(view: View, from: string, to: string): View;   // from → to в tg, без повторов
export function visibleItems(c: Catalog, view: View): Item[];          // раздел ∧ все выбранные теги, по updated от новых к старым
export type EmptyKind = 'tags' | 'section' | 'catalog';
export function emptyState(c: Catalog, view: View): EmptyKind;
export function searchCatalog(items: readonly Item[], query: string, kd: KindFilter): Item[];
```

`fixtures/catalog.json` — вымышленный каталог из 9 записей. На нём построены тесты этой и следующих задач и режим fake. Постер каждой записи проверить командой `curl -sI https://image.tmdb.org/t/p/w185<path>` (публичный CDN, ключ не нужен): если ответ не 200, ставить `poster: ''`.

| id | title | kind | status | tags | прочее |
|---|---|---|---|---|---|
| movie:603 | Матрица (orig The Matrix, 1999) | film | liked | пересмотреть | |
| movie:550 | Бойцовский клуб | film | liked | пересмотреть, с друзьями | |
| tv:94605 | Аркейн | animseries | liked | | `from: "rezka:топчики"` |
| movie:157336 | Интерстеллар | film | later | | |
| movie:129 | Унесённые призраками | cartoon | later | с друзьями | |
| movie:4935 | Ходячий замок | cartoon | later | | без `updated`, `year`, `poster`, `orig` и `tags` |
| tv:1396 | Во все тяжкие | series | meh | | |
| movie:680 | Криминальное чтиво | film | disliked | | |
| tv:1399 | Игра престолов | series | dropped | | |

Общий список тегов: `["пересмотреть", "с друзьями", "однажды"]`. `updated` — разные даты декабря 2026; порядок в «Топчике» по `updated`: Матрица, Бойцовский клуб, Аркейн.

- [ ] **Step 1:** написать падающие тесты на `fixtures/catalog.json` (`c` — каталог, `items = c.items`).

```ts
expect(countByStatus(items, 'cartoon')).toMatchObject({ later: 2, liked: 0 });
expect(tagFacets(c, { st: 'liked', kd: 'all', tg: ['однажды'] })).toEqual([
  { tag: 'пересмотреть', count: 2, selected: false },
  { tag: 'с друзьями', count: 1, selected: false },
  { tag: 'однажды', count: 0, selected: true },
]);
expect(visibleItems(c, { st: 'liked', kd: 'all', tg: ['пересмотреть', 'с друзьями'] }).map((i) => i.id)).toEqual(['movie:550']);
expect(visibleItems(c, { st: 'later', kd: 'all', tg: [] }).at(-1)!.id).toBe('movie:4935');   // без updated — последним
expect(emptyState(c, { st: 'liked', kd: 'all', tg: ['однажды'] })).toBe('tags');
expect(emptyState(c, { st: 'liked', kd: 'series', tg: [] })).toBe('section');
expect(emptyState({ items: [], tags: [] }, { st: 'later', kd: 'all', tg: [] })).toBe('catalog');
expect(searchCatalog(items, 'УНЕСЕННЫЕ', 'all').map((i) => i.title)).toEqual(['Унесённые призраками']);   // ё = е, регистр не важен
expect(searchCatalog(items, 'matrix', 'all').map((i) => i.id)).toEqual(['movie:603']);   // по оригинальному названию
expect(searchCatalog(items, 'друзь', 'all')).toHaveLength(2);   // по тегу «с друзьями»
expect(searchCatalog(items, 'замок', 'all')).toHaveLength(1);   // у записи нет orig и tags
expect(normalizeView({ st: 'liked', kd: 'all' })).toEqual({ st: 'liked', kd: 'all', tg: [] });
expect(normalizeView({ st: 'bogus', kd: 1, tg: 'x' })).toEqual({ st: 'later', kd: 'all', tg: [] });
expect(normalizeView(null)).toEqual({ st: 'later', kd: 'all', tg: [] });
expect(pruneView({ st: 'liked', kd: 'all', tg: ['однажды', 'gone'] }, c).tg).toEqual(['однажды']);
expect(renameInView({ st: 'liked', kd: 'all', tg: ['a', 'b'] }, 'a', 'b').tg).toEqual(['b']);
```

- [ ] **Step 2:** `cd /Users/webcrab/Claude/kinoteka-react && npx vitest run src/shared/domain/filters.test.ts` → FAIL.
- [ ] **Step 3:** реализовать `filters.ts`; собрать `fixtures/catalog.json` по таблице.
- [ ] **Step 4:** тот же запуск → PASS.
- [ ] **Step 5:** коммит «Домен: фильтры, поиск и тестовый каталог».

---

### Task 4: Хранилище и клиент GitHub

**Files:**
- Create: `src/shared/storage/kv.ts`, `src/shared/storage/memory.ts`, `src/shared/github/base64.ts`, `src/shared/github/client.ts`.
- Test: `kv.test.ts`, `base64.test.ts`, `client.test.ts` рядом с модулями.

**Interfaces:**
- Consumes: `Catalog`, `fix` из задачи 2.
- Produces:

```ts
export interface Kv {
  get<T>(key: string, fallback: T): T;
  set(key: string, value: unknown): void;
  remove(key: string): void;
}
export function createKv(prefix: string, storage?: Storage): Kv;   // JSON; ошибки чтения и записи глотаются (строка 164)
export class MemoryStorage implements Storage {}
export function encodeBase64Utf8(text: string): string;
export function decodeBase64Utf8(b64: string): string;            // пробелы и переводы строк игнорируются
export interface Pulled { catalog: Catalog; sha: string | null }
export interface GithubClient {
  pull(): Promise<Pulled>;
  push(c: Catalog, sha: string | null, message: string): Promise<{ sha: string }>;
}
export class GithubError extends Error { constructor(readonly status: number, message: string) }
export function createGithubClient(opts: { token: string; repo: string; fetch?: typeof fetch }): GithubClient;
```

Как работает клиент:
- `pull`:
  - запрос `GET https://api.github.com/repos/{repo}/contents/data.json?t={Date.now()}` с `cache: 'no-store'`;
  - 404 → `{ catalog: fix({}), sha: null }`;
  - другой неуспешный ответ → `GithubError(status, status === 401 ? 'GitHub не принял токен' : 'GitHub: ошибка ' + status)`;
  - если `encoding === 'none'` (файл больше 1 МБ) — повторный GET с `Accept: application/vnd.github.raw+json`, тело ответа — текст JSON; `sha` — из первого ответа.
- `push`:
  - `PUT` без `?t`, тело `{ message, content: encodeBase64Utf8(JSON.stringify(c, null, 1) + '\n'), sha? }`;
  - успех → `{ sha: json.content.sha }`; неуспешный ответ → `GithubError(status, 'GitHub: ошибка ' + status)`.

- [ ] **Step 1:** написать падающие тесты; `fetch` — `vi.fn()`.

```ts
const kv = createKv('kt.', storage);
storage.setItem('kt.view', '{"st":"liked","kd":"all"}');
expect(kv.get('view', null)).toEqual({ st: 'liked', kd: 'all' });
storage.setItem('kt.bad', '{');
expect(kv.get('bad', 7)).toBe(7);
expect(decodeBase64Utf8(encodeBase64Utf8('Тухля ё «»'))).toBe('Тухля ё «»');
expect(decodeBase64Utf8(encodeBase64Utf8('я'.repeat(70000)))).toHaveLength(70000);
expect(decodeBase64Utf8('0KLRg9GF0LvRjw==\n')).toBe('Тухля');
it('pull sends the auth headers from Global Constraints and decodes the content');   // items[0].title === 'Матрица', sha === 's1'
it('pull returns an empty catalog on 404');
it('pull rejects 401 with «GitHub не принял токен»');
it('pull reads raw content when the file is over 1 MB');   // первый ответ {content: '', encoding: 'none', sha: 's2'} → второй вызов с Accept application/vnd.github.raw+json; sha берётся из первого ответа
it('push sends message, sha and base64 of JSON with a 1-space indent and a trailing newline');
it('push omits sha when it is null');
it('push rejects a GithubError with status 409');
```

- [ ] **Step 2:** `cd /Users/webcrab/Claude/kinoteka-react && npx vitest run src/shared/storage src/shared/github` → FAIL.
- [ ] **Step 3:** реализовать.
- [ ] **Step 4:** тот же запуск → PASS.
- [ ] **Step 5:** коммит «Хранилище и клиент GitHub».

---

### Task 5: Стор каталога и очередь сохранений

**Files:**
- Create: `src/shared/store/store.ts`, `src/shared/sync/catalogStore.ts`.
- Test: `src/shared/store/store.test.ts`, `src/shared/sync/catalogStore.test.ts`.

**Interfaces:**
- Consumes: `Kv`, `GithubClient`, `GithubError` из задачи 4; `Catalog`, `Recipe`, `fix` из задачи 2.
- Produces:

```ts
export interface Store<T> {
  get(): T;
  set(next: T | ((prev: T) => T)): void;
  subscribe(listener: () => void): () => void;
}
export function createStore<T>(initial: T): Store<T>;
export function persistTo<T>(store: Store<T>, kv: Kv, key: string): () => void;
export function useStore<T>(store: Pick<Store<T>, 'get' | 'subscribe'>): T;   // useSyncExternalStore

export type SyncLabel = '' | 'Загружаю…' | 'Сохраняю…' | 'Нет связи' | 'Не сохранено';
export interface CatalogState { catalog: Catalog; sha: string | null; sync: SyncLabel }
export interface CatalogStore {
  get(): CatalogState;
  subscribe(listener: () => void): () => void;
  change(recipe: Recipe, message: string): void;
  refresh(): Promise<void>;
  setRemote(remote: GithubClient | null): void;
  reset(): void;           // пустой каталог, sha = null, сохранить
  busy(): boolean;         // есть незавершённые сохранения
  idle(): Promise<void>;   // очередь пуста (для тестов)
}
export function createCatalogStore(opts: { kv: Kv; notify: (text: string) => void }): CatalogStore;
```

Поведение описано в разделе «Данные и синхронизация» спеки (строки 183–211 старого файла). Дополнительно:
- Состояние неизменяемое: рецепт применяется к `structuredClone` каталога.
- Начальное состояние: `fix(kv.get('data', {}))` и `kv.get('sha', null)`.
- Экран всегда = последняя копия с GitHub плюс ещё не отправленные изменения поверх. После успешного `push` каталог — свежая копия с этим рецептом и с рецептами, которые ещё ждут в очереди; `sha` — из ответа. Так же после `refresh`. В старом сайте второе изменение пропадало с экрана, пока сохранялось первое.
- Неудача: `notify(текст ошибки)`, `sync = 'Не сохранено'`, затем `refresh()`; итоговый `sync` — как у `refresh` (пусто или «Нет связи»).

- [ ] **Step 1:** написать падающие тесты. Удалённый репозиторий — скриптуемый фейк `GithubClient` прямо в тесте.

```ts
it('applies the change locally and persists before any network call');   // get().catalog изменён синхронно, kv 'data' обновлён
it('without a remote notifies the local-only message');   // 'Сохранено только на этом устройстве — добавьте токен GitHub в настройках'
it('re-applies the recipe on the fresh copy and pushes with its sha and message');
it('preserves a change made on another device between pull and push');   // push №1 → 409; pull №2 отдаёт каталог с чужим тегом; в итоге оба изменения
it('retries on 409 and 422 and gives up after 4 attempts');   // notify('Не удалось сохранить, попробуйте ещё раз')
it('stops on other errors, notifies and refreshes');   // pull → GithubError(401, 'GitHub не принял токен'); после refresh каталог = удалённый, sync пустой
it('serializes changes: the second push is based on the result of the first');
it('a queued change stays visible after the earlier push succeeds');   // push №1 ждёт deferred; второй change; push №1 завершается → второе изменение всё ещё в get().catalog
it('keeps unknown fields of items when saving');   // поле from уходит в push
it('refresh replaces catalog and sha');
it('refresh failure keeps the catalog, sets «Нет связи» and notifies the error');
it('busy() is true while saving; sync is «Сохраняю…» and then empty');
it('reset empties the catalog and sha and persists them');
```

- [ ] **Step 2:** `cd /Users/webcrab/Claude/kinoteka-react && npx vitest run src/shared/store src/shared/sync` → FAIL.
- [ ] **Step 3:** реализовать.
- [ ] **Step 4:** тот же запуск → PASS.
- [ ] **Step 5:** коммит «Синхронизация каталога с GitHub».

---

### Task 6: Шифрование входа

**Files:**
- Create: `src/shared/crypto/seal.ts`, `src/backend/fixtures/access.json`.
- Test: `src/shared/crypto/seal.test.ts` (WebCrypto в jsdom даёт `src/test/setup.ts`).

**Interfaces — Produces** (алгоритм — строки 421–434 старого файла):

```ts
export interface SealedBox { v: 1; kdf: 'PBKDF2-SHA256-600000'; salt: string; iv: string; ct: string }
export function seal(password: string, payload: unknown): Promise<SealedBox>;
export function unseal<T>(password: string, box: SealedBox): Promise<T>;
```

Фикстура `access.json` — файл входа, зашифрованный кодом старого сайта, пароль `kinoteka-test`. Записать дословно:

```json
{"v":1,"kdf":"PBKDF2-SHA256-600000","salt":"y/NULby7F2Hncb66f7v1BQ==","iv":"vDbD6GSP/awbcqhy","ct":"6vsdYAa6Xok3Vf11o5HHYZbE92iIIDzC5vMPw8OmZrPoESH8Kh+XCZfaL9Nkz4KX2II+4L3yIgcIiyJ8usVYOyUj3dmuUL8UNJ2CYx0CfwWMaUHOyIEkdH8="}
```

- [ ] **Step 1:** написать падающие тесты.

```ts
it('opens a box made by the old site', async () => {
  expect(await unseal('kinoteka-test', fixture)).toEqual({ tmdb: 'fake-tmdb-key', gh: 'fake-gh-token', repo: 'fake/kinoteka-data' });
});
it('round-trips and produces {v: 1, kdf: "PBKDF2-SHA256-600000"} with a 16-byte salt and a 12-byte iv');
it('rejects a wrong password');
```

- [ ] **Step 2:** `cd /Users/webcrab/Claude/kinoteka-react && npx vitest run src/shared/crypto` → FAIL.
- [ ] **Step 3:** реализовать.
- [ ] **Step 4:** тот же запуск → PASS.
- [ ] **Step 5:** коммит «Шифрование файла входа».

---

### Task 7: Клиент и маппинг TMDB

**Files:**
- Create: `src/shared/tmdb/types.ts`, `client.ts`, `map.ts`.
- Фикстуры: `src/backend/fixtures/tmdb/search.json`, `movie-603.json`, `tv-1399.json`, `person-6384.json`, `person-9340.json`.
- Test: `src/shared/tmdb/client.test.ts`, `map.test.ts`.

**Interfaces:**
- Consumes: `Item`, `Media`, `kindOf` из задачи 2.
- Produces:

```ts
export interface TmdbClient {
  search(query: string): Promise<TmdbSearchResponse>;
  details(media: Media, id: number): Promise<TmdbDetails>;
  person(id: number): Promise<TmdbPerson>;
}
export class TmdbError extends Error { constructor(readonly status: number, message: string) }
export function createTmdbClient(opts: { key: string; fetch?: typeof fetch }): TmdbClient;
export function toItem(raw: TmdbListItem, media?: Media): Item;   // строки 223–226; жанры из genre_ids или genres
export function searchItems(resp: TmdbSearchResponse): Item[];      // только movie и tv
export interface PersonRef { id: number; name: string; photo: string; sub: string }
export interface TitleDetails {
  item: Item;
  people: { label: 'Режиссёр' | 'Создатели'; list: PersonRef[] };
  cast: PersonRef[];
  similar: Item[];
  extra: string;
}
export function mapTitleDetails(raw: TmdbDetails, media: Media): TitleDetails;   // строки 339–349
export function fmtRuntime(min: number | null | undefined): string;              // строка 291
export interface PersonPage {
  id: number; name: string; photo: string; born: string; place: string; bio: string;
  directed: Item[]; acted: Item[];
}
export function mapPerson(raw: TmdbPerson): PersonPage;   // строки 359–365
```

Запросы клиента:
- `search` → `/search/multi` с `{ query: q.trim(), include_adult: 'false' }`;
- `details` → `/{media}/{id}` с `{ append_to_response: 'credits,recommendations,similar' }`;
- `person` → `/person/{id}` с `{ append_to_response: 'combined_credits' }`;
- ошибки: 401 → `'TMDB не принял ключ'`, иначе `'TMDB: ошибка ' + status`.

Фикстуры (только поля, которые читает код; названия на русском, как отдаёт `ru-RU`; `poster_path` и `profile_path` проверены так же, как постеры в задаче 3, иначе `null`):
- `search.json`:
  - 603 «Матрица», orig «The Matrix» (movie, [878, 28]);
  - 604 «Матрица: Перезагрузка» (movie);
  - 55931 «Аниматрица» (movie, [16, 878]);
  - 13 «Форрест Гамп» (movie, [35, 18]);
  - 1399 «Игра престолов» (tv, [10765, 18]);
  - 94605 «Аркейн» (tv, [16, 10765]);
  - 6384 «Киану Ривз» (person).
- `movie-603.json`:
  - дата выхода 1999-03-30, длительность 136, рейтинг 8.2, `genres`: «фантастика» (878), затем «боевик» (28);
  - crew: Лана Вачовски 9340 и Лилли Вачовски 9339 (Director), плюс продюсер;
  - cast: 16 человек, первый — Киану Ривз 6384, роль «Нео»;
  - recommendations [604, 605], similar [604, 280].
- `tv-1399.json`: created_by — Дэвид Бениофф и Д. Б. Уайсс; 8 сезонов; рейтинг 8.4.
- `person-6384.json`:
  - день рождения 1964-09-02, место «Бейрут, Ливан»;
  - cast: 603 (дважды), 604, ток-шоу с genre_ids [10767], новости с [10763], документальный фильм с ролью «Himself»;
  - crew: «Мастер тай-цзи» (76203, 2013), job Director.
- `person-9340.json`: crew Director для 603 и 604; cast пустой.

- [ ] **Step 1:** написать падающие тесты.

```ts
it('uses Bearer for v4 tokens and api_key for v3 keys');
it('sends language=ru-RU');
it('maps 401 to «TMDB не принял ключ»');
expect(searchItems(search).map((i) => i.id)).toEqual(['movie:603', 'movie:604', 'movie:55931', 'movie:13', 'tv:1399', 'tv:94605']);
expect(toItem(search.results[2]!).kind).toBe('cartoon');
expect(toItem(search.results[5]!).kind).toBe('animseries');
const d = mapTitleDetails(movie603, 'movie');
expect(d.people.label).toBe('Режиссёр');
expect(d.people.list.map((p) => p.id)).toEqual([9340, 9339]);
expect(d.cast).toHaveLength(15);
expect(d.cast[0]).toMatchObject({ id: 6384, sub: 'Нео' });
expect(d.similar.map((i) => i.id)).toEqual(['movie:604', 'movie:605', 'movie:280']);
expect(d.extra).toBe('фантастика, боевик · 2 ч 16 мин · ★ 8.2');
expect(d.item).toMatchObject({ id: 'movie:603', kind: 'film', year: '1999', orig: 'The Matrix' });
expect(toItem({ ...movie603, genres: [{ id: 16, name: 'мультфильм' }] }, 'movie').kind).toBe('cartoon');   // тип по genres, как по genre_ids
expect(mapTitleDetails(tv1399, 'tv')).toMatchObject({ people: { label: 'Создатели' }, extra: expect.stringContaining('8 сез.') });
expect(fmtRuntime(120)).toBe('2 ч 0 мин');
expect(fmtRuntime(45)).toBe('45 мин');
expect(fmtRuntime(0)).toBe('');
const p = mapPerson(person6384);
expect(p).toMatchObject({ name: 'Киану Ривз', born: '1964 г. р.', place: 'Бейрут, Ливан' });
expect(p.acted.map((i) => i.id)).toEqual(['movie:604', 'movie:603']);   // без повторов, ток-шоу и Himself; от новых к старым
expect(p.directed).toHaveLength(1);
```

- [ ] **Step 2:** `cd /Users/webcrab/Claude/kinoteka-react && npx vitest run src/shared/tmdb` → FAIL.
- [ ] **Step 3:** реализовать.
- [ ] **Step 4:** тот же запуск → PASS.
- [ ] **Step 5:** коммит «TMDB: клиент и маппинг».

---

### Task 8: Бэкенды real и fake

**Files:**
- Create: `src/backend/types.ts`, `real.ts`, `fake.ts`, `guard.ts`, `index.ts`, `public/placeholder-poster.svg`.
- Test: `src/backend/fake.test.ts`, `guard.test.ts`, `real.test.ts`.

**Interfaces:**
- Consumes:
  - `createGithubClient`, `GithubClient`, `GithubError` — задача 4;
  - `createTmdbClient`, `TmdbClient`, `TmdbError` и фикстуры TMDB — задача 7;
  - `SealedBox` и фикстура `access.json` — задача 6;
  - `Cfg`, `Catalog`, `fix` — задача 2; `normalize` и `fixtures/catalog.json` — задача 3.
- Produces:

```ts
export type ImageSize = 'w185' | 'w342' | 'w500';
export interface Backend {
  mode: 'real' | 'fake';
  kvPrefix: 'kt.' | 'kt-dev.';
  github(cfg: Cfg): GithubClient | null;    // null без cfg.gh
  tmdb(cfg: Cfg): TmdbClient | null;        // null без cfg.tmdb
  accessBox(): Promise<SealedBox | null>;    // null, если файла нет или он не читается
  imageUrl(path: string, size: ImageSize): string;
  testPassword?: string;                     // только у fake: подсказка на форме входа
}
export function createRealBackend(opts?: { fetch?: typeof fetch; base?: string }): Backend;   // `${base}access.json?t=…`, cache: 'no-store'
export const FAKE_PASSWORD = 'kinoteka-test';
export interface FakeBackend extends Backend {
  remote: { log(): string[]; catalog(): Catalog; failNext(status: number): void };
}
export function createFakeBackend(opts?: { storage?: Storage; images?: 'cdn' | 'local' }): FakeBackend;
export function installNetworkGuard(target?: { fetch: typeof fetch }): void;   // повторный вызов ничего не меняет
export function loadBackend(): Promise<Backend>;   // по import.meta.env.VITE_BACKEND; fake — через динамический import
```

Как устроен fake:
- **GitHub:**
  - каталог и `sha` хранятся в `storage` под ключом `kt-dev.remote` и переживают перезагрузку;
  - начальные данные — `fixtures/catalog.json`, `sha` — `fake-1`, `fake-2`…;
  - `push` со старым `sha` → `GithubError(409)`;
  - `failNext(status)` — следующий вызов падает с этим статусом;
  - `log()` — тексты коммитов.
- **TMDB:**
  - `search` фильтрует `search.json` по `normalize` названия и оригинального названия;
  - `details` и `person` ищут по id в фикстурах, иначе `TmdbError(404, 'TMDB: ошибка 404')`.
- **Картинки:** `imageUrl` при `cdn` → `https://image.tmdb.org/t/p/{size}{path}`, при `local` → `${BASE_URL}placeholder-poster.svg`.
- `createFakeBackend` вызывает `installNetworkGuard()` и задаёт `testPassword: FAKE_PASSWORD`. Остальной код не импортирует `fake.ts` напрямую, иначе тестовый пароль попадёт в production-сборку.

- [ ] **Step 1:** написать падающие тесты.

```ts
it('fake remote keeps data across instances on the same storage');
it('fake push with a stale sha fails with 409');
it('failNext makes the next call fail with that status');
it('fake github is null without a token; fake tmdb is null without a key');
it('fake search matches ё/е and original titles');
it('fake details of an unknown id rejects «TMDB: ошибка 404»');
it('fake accessBox opens with FAKE_PASSWORD');
it('the guard rejects api.github.com and api.themoviedb.org and lets other hosts through');
it('real accessBox returns null on 404 and on a network error');
expect(createFakeBackend({ images: 'local' }).imageUrl('/x.jpg', 'w342')).toBe('/kinoteka/placeholder-poster.svg');
```

- [ ] **Step 2:** `cd /Users/webcrab/Claude/kinoteka-react && npx vitest run src/backend` → FAIL.
- [ ] **Step 3:** реализовать.
- [ ] **Step 4:** тот же запуск → PASS.
- [ ] **Step 5:** коммит «Бэкенды real и fake».

---

### Task 9: Сервисы и запросы TMDB в React

**Files:**
- Create: `src/app/services.ts`, `src/app/context.tsx`, `src/app/QueryProvider.tsx`, `src/shared/tmdb/queries.ts`.
- Test: `src/app/services.test.ts`, `src/shared/tmdb/queries.test.tsx`.

**Interfaces:**
- Consumes: всё из задач 2–8.
- Produces:

```ts
export interface ToastMsg { id: number; text: string }
export interface Services {
  backend: Backend;
  kv: Kv;
  config: Store<Cfg>;
  view: Store<View>;
  catalog: CatalogStore;
  toasts: Store<ToastMsg | null>;
  notify(text: string): void;
  queryClient: QueryClient;
  clearTmdbCache(): Promise<void>;
}
export function createServices(backend: Backend, opts?: { storage?: Storage; persist?: boolean }): Services;

// context.tsx
export function ServicesProvider(props: { services: Services; children: ReactNode }): JSX.Element;
export function useServices(): Services;
export function useCfg(): Cfg;
export function useViewState(): [View, (next: View | ((prev: View) => View)) => void];
export function useCatalog(): CatalogState;
export function useTmdb(): TmdbClient | null;   // backend.tmdb(cfg), запоминается по cfg.tmdb

// QueryProvider.tsx: при persist — PersistQueryClientProvider (IndexedDB через idb-keyval,
// ключ `${kvPrefix}tmdb`, maxAge 7 дней), иначе обычный QueryClientProvider

// queries.ts
export function searchOptions(tmdb: TmdbClient, q: string);                     // key ['tmdb','search',q], staleTime 1 ч, select: searchItems
export function detailsOptions(tmdb: TmdbClient, media: Media, id: number);    // key ['tmdb','details',media,id], staleTime 7 дн.
export function personOptions(tmdb: TmdbClient, id: number);                   // key ['tmdb','person',id], staleTime 7 дн.
export function useSearchItems(q: string): { items: Item[]; pending: boolean; error: Error | null };   // enabled: tmdb && q.length >= 2; keepPreviousData
export function useTitleDetails(media: Media, id: number): UseQueryResult<TitleDetails>;
export function usePersonPage(id: number): UseQueryResult<PersonPage>;
export function usePrefetchTitle(): (item: Pick<Item, 'media' | 'tmdb'>) => void;
```

Что делает `createServices`:
- kv создаётся с префиксом `backend.kvPrefix`;
- `config` читается из `kv 'cfg'`, по умолчанию `{ tmdb: '', gh: '', repo: DEFAULT_REPO }`;
- `view` — `normalizeView(kv 'view')`;
- оба стора сохраняются через `persistTo`;
- `catalog.setRemote(backend.github(cfg))` — сразу и при каждой смене `config`;
- при каждом изменении каталога `view = pruneView(view, catalog)`;
- QueryClient: `gcTime` 7 дней, `retry: 1`, `refetchOnWindowFocus: false`;
- `clearTmdbCache` — `queryClient.clear()` и удаление сохранённого кеша.

- [ ] **Step 1:** написать падающие тесты.

```ts
it('reads old kt.* values');   // real-бэкенд с заглушкой fetch; storage с kt.cfg и kt.view старого вида → config и view с tg: []; fetch не вызывался
it('drops deleted tags from the view');   // view.tg ['однажды'] → change(deleteTag('однажды')) → view.tg []
it('switching config switches the catalog remote');   // cfg.gh = '' → change → сообщение «Сохранено только на этом устройстве…»
it('notify bumps the toast id');
it('useSearchItems returns movies and series only');   // renderHook внутри ServicesProvider на fake-бэкенде
it('useSearchItems is idle without a TMDB key and for one letter');
it('usePrefetchTitle fills the details cache');   // queryClient.getQueryData(['tmdb', 'details', 'movie', 603]) определено
```

- [ ] **Step 2:** `cd /Users/webcrab/Claude/kinoteka-react && npx vitest run src/app src/shared/tmdb/queries.test.tsx` → FAIL.
- [ ] **Step 3:** реализовать.
- [ ] **Step 4:** тот же запуск → PASS.
- [ ] **Step 5:** коммит «Сервисы приложения и запросы к TMDB».

---

### Task 10: Навигация, шторки, тосты и каркас App

**Files:**
- Create:
  - `src/app/nav.ts`, `SheetHost.tsx`, `App.tsx`, `useAutoRefresh.ts`;
  - `src/shared/ui/Sheet.tsx`, `NavRow.tsx`, `ToastViewport.tsx`, `Button.tsx`, `ConfirmButton.tsx`;
  - `src/test/renderApp.tsx`.
- Modify: `src/main.tsx`.
- Test: `nav.test.tsx`, `Sheet.test.tsx`, `ConfirmButton.test.tsx`, `ToastViewport.test.tsx`, `App.test.tsx` рядом с модулями.

**Interfaces:**
- Consumes: сервисы и хуки из задачи 9, `loadBackend` и `FakeBackend` из задачи 8, `MemoryStorage` из задачи 4.
- Produces:

```ts
export interface SheetState { depth: number; item?: Item }
export function titlePath(item: Pick<Item, 'media' | 'tmdb'>): string;   // `/${media}/${tmdb}`
export function bootstrapHistory(base: string): void;
// вызывается один раз до рендера. Если открыт адрес шторки, а у history.state нет depth (прямая ссылка),
// текущая запись заменяется каталогом (replaceState), а адрес шторки кладётся сверху с { depth: 1 } (pushState).
// Так под любой шторкой лежит каталог: «Закрыть» после прямой ссылки ведёт на каталог, перезагрузка ничего не ломает.
export function useSheetNav(): {
  open(path: string, item?: Item): void;   // navigate(path, { state: { depth: depth + 1, item } })
  back(): void;                            // history.back()
  close(): void;                           // history.go(-depth)
  depth: number;                           // 0 на каталоге
  item: Item | undefined;
};
export function Sheet(props: { open: boolean; onClose(): void; labelledBy?: string; resetKey?: string; children: ReactNode }): JSX.Element;
// <dialog> + showModal(); Esc (событие cancel) и клик по фону → onClose; смена resetKey — прокрутка панели к началу.
// Стили — строки 69–72 старого файла; появление — transform и opacity через @starting-style, с учётом prefers-reduced-motion.
export function NavRow(props: { extra?: ReactNode }): JSX.Element;   // «← Назад» только при depth > 1, распорка, extra, «Закрыть» (строка 287)
export function Button(props: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' }): JSX.Element;   // .btn, строки 89–91
export function ConfirmButton(props: { label: string; confirmLabel: string; onConfirm(): void; variant?: 'ghost' | 'danger' }): JSX.Element;
export function ToastViewport(): JSX.Element;   // services.toasts, 2600 мс, role="status"; строки 116–119
export function useAutoRefresh(): void;         // visibilitychange (вкладка видна) и online → catalog.refresh(), если !catalog.busy()
export function App(props: { services: Services }): JSX.Element;
// Router base = BASE_URL без завершающего «/»; внутри — главный экран, SheetHost, AuthGate (задача 16), ToastViewport
export function renderApp(opts?: {
  path?: string; state?: SheetState; catalog?: Catalog; cfg?: Partial<Cfg>; view?: Partial<View>;
}): RenderResult & { services: Services; backend: FakeBackend; user: UserEvent };
// ставит адрес (base + path) и state, вызывает bootstrapHistory; fake-бэкенд на MemoryStorage, без сохранения кеша TMDB;
// по умолчанию вход выполнен (ключи из фикстуры), каталог — fixtures/catalog.json; seed пишется в kt-dev.data и kt-dev.remote
```

Остальное:
- `SheetHost`:
  - `<Switch>` по `/movie/:id`, `/tv/:id`, `/person/:id`, `/tags`, `/settings` внутри одного `<Sheet>`;
  - шторка открыта, если маршрут совпал; `onClose = nav.close`, `resetKey` — путь;
  - страницы пока — заглушки с заголовком, их заменят задачи 13–16;
  - `/tags` и `/settings` загружаются через `React.lazy`.
- `main.tsx`:
  - `bootstrapHistory(import.meta.env.BASE_URL)`, затем `loadBackend()` → `createServices(backend)` → `createRoot(…).render(<StrictMode><App services={…} /></StrictMode>)`;
  - `window.addEventListener('vite:preloadError', () => location.reload())`.

- [ ] **Step 1:** написать падающие тесты.

```ts
it('open pushes depth and item into history.state');   // после двух open: history.state.depth === 2
it('close from depth 2 goes back two steps');   // vi.spyOn(history, 'go') → toHaveBeenCalledWith(-2)
it('a direct link gets the catalog beneath it');   // /kinoteka/movie/603 без state → history.state.depth === 1; close → location.pathname === '/kinoteka/'
it('bootstrapHistory leaves a reloaded sheet and the catalog alone');   // state { depth: 2 } или путь каталога → history.length не меняется
it('NavRow shows «← Назад» only deeper than one sheet');
it('Sheet closes on Escape and on a backdrop click, not on a panel click');
it('Sheet scrolls to the top when resetKey changes');
it('ConfirmButton asks first and confirms on the second click');
it('ToastViewport shows the text and hides it after 2600 ms');   // vi.useFakeTimers
it('refreshes when the page becomes visible, unless saving');   // spy на services.catalog.refresh
```

- [ ] **Step 2:** `cd /Users/webcrab/Claude/kinoteka-react && npx vitest run src/app src/shared/ui` → FAIL.
- [ ] **Step 3:** реализовать.
- [ ] **Step 4:** тот же запуск → PASS.
- [ ] **Step 5:** коммит «Навигация, шторки и тосты».

---

### Task 11: Главный экран

**Files:**
- Create:
  - `src/features/catalog/CatalogScreen.tsx`, `Header.tsx`, `SearchBox.tsx`, `StatusTabs.tsx`, `KindTabs.tsx`, `TagFilter.tsx`, `CatalogGrid.tsx`, `TitleCard.tsx`, `EmptyState.tsx`;
  - `src/shared/ui/Poster.tsx`, `StatusIcon.tsx`, `StatusBadge.tsx`, `Chip.tsx`.
- Modify: `src/app/App.tsx` — рендерит `CatalogScreen`, строку поиска держит в состоянии App.
- Test: `src/features/catalog/CatalogScreen.test.tsx`.

**Interfaces:**
- Consumes: фильтры (задача 3); сервисы, хуки и `usePrefetchTitle` (задача 9); `useSheetNav`, `titlePath` (задача 10); `Logo` (задача 1).
- Produces:

```ts
export function StatusIcon(props: { status: Status; color?: string; className?: string }): JSX.Element;
// lucide: Bookmark, Flame, ThumbsUp, Meh, ThumbsDown; strokeWidth 2.2
export function StatusBadge(props: { status: Status }): JSX.Element;   // .badge, строки 66 и 106
export function Poster(props: { item: Pick<Item, 'poster' | 'title'>; sizes: string; className?: string }): JSX.Element;
// img: srcSet w185/w342/w500 через backend.imageUrl, sizes, loading="lazy", decoding="async", crossOrigin="anonymous", alt="";
// без постера — название (строки 60–62, 243)
export function Chip(props: { pressed: boolean; onClick(): void; children: ReactNode; count?: number }): JSX.Element;   // .tag, строки 108–110
export function TitleCard(props: { item: Item; sizes: string; showStatus?: boolean; mini?: boolean }): JSX.Element;
// кнопка .it (строки 59–65, 244–248, 289–290): open(titlePath(item), item);
// prefetch на pointerenter, touchstart и focus;
// showStatus — значок статуса этой записи из каталога, если она там есть;
// mini — под карточкой только год, без типа
export function CatalogScreen(props: { q: string; onQ(q: string): void }): JSX.Element;
```

Поведение:
- **Шапка** — строки 123–138 и 31–54 старого файла.
  - Справа от логотипа — `catalog.sync`.
  - Шестерёнка — lucide `Settings`, открывает `open('/settings')`.
  - Крестик очистки — lucide `X`.
  - В режиме fake рядом с логотипом — бейдж «Тестовые данные».
- **Вкладки статусов** считаются через `countByStatus`. Нажатие очищает поиск; при смене статуса `tg = []`.
- **Фильтр тегов** — через `tagFacets`; кнопка «Сбросить», когда что-то выбрано; скрыт при поиске или если тегов нет.
- **Список** — `visibleItems`; пустые состояния — `emptyState` и тексты строки 274.
- **Сетка** — `sizes="(max-width: 480px) 33vw, 180px"`.

- [ ] **Step 1:** написать падающие тесты; `renderApp` на фикстурном каталоге.

```ts
it('shows status tabs with counts');   // Напотом 3, Топчик 3, Пойдет 1, Тухля 1, Бросили 1
it('the kind filter changes the counts');   // «Мультфильмы» → Напотом 2, Топчик 0
it('lists the section newest first');   // Топчик: Матрица, Бойцовский клуб, Аркейн
it('the tag filter is AND and «Сбросить» clears it');
it('switching to another status resets selected tags; the same status keeps them');
it('shows the empty states');   // «Ничего с такими тегами», «Здесь пока пусто», «Каталог пуст»
it('a title without year and updated renders and goes last');   // Ходячий замок: только «Мультфильм», последним в «Напотом»
it('a card without a poster shows the title');   // Ходячий замок
it('clicking a card opens /kinoteka/movie/603 with the item in history.state');
it('shows the «Тестовые данные» badge in fake mode');
it('shows the sync label while saving');   // services.catalog.change(…) → в шапке «Сохраняю…», после сохранения пусто
```

- [ ] **Step 2:** `cd /Users/webcrab/Claude/kinoteka-react && npx vitest run src/features/catalog` → FAIL.
- [ ] **Step 3:** реализовать. Стили — из старого CSS утилитами Tailwind.
- [ ] **Step 4:** тот же запуск → PASS.
- [ ] **Step 5:** посмотреть `http://localhost:8792/kinoteka/` в браузере Claude на ширине 390 и 1280 px.
- [ ] **Step 6:** коммит «Главный экран: вкладки, фильтры, сетка».

---

### Task 12: Поиск

**Files:**
- Create: `src/shared/lib/useDebounced.ts`, `src/features/catalog/SearchResults.tsx`.
- Modify: `src/features/catalog/CatalogScreen.tsx`.
- Test: `src/features/catalog/SearchResults.test.tsx`.

**Interfaces:**
- Consumes: `useSearchItems` (задача 9), `searchCatalog` (задача 3), `TitleCard` (задача 11).
- Produces:

```ts
export function useDebounced<T>(value: T, ms: number): T;
export function SearchResults(props: { q: string }): JSX.Element;
// строки 262–270 старого файла; запрос к TMDB — по useDebounced(q.trim(), 350)
```

- [ ] **Step 1:** написать падающие тесты.

```ts
it('one letter shows only own matches');   // «В ваших списках», без «Найдено в TMDB»
it('finds in TMDB after typing');
// «матрица» → «Найдено в TMDB»: «Матрица: Перезагрузка» и «Аниматрица»;
// «Матрица» (уже в каталоге) — только в «В ваших списках», со значком «Топчик»
it('the kind filter applies to both lists');
it('without a TMDB key shows «Нужен ключ TMDB»');
it('fast typing shows results of the last query only');   // «мат», сразу заменить на «форрест» → только «Форрест Гамп», без «Матрица: Перезагрузка»
it('the clear button empties the query and returns to the section');
it('the query stays after a title is opened and closed');   // каталог под шторкой не размонтируется
```

- [ ] **Step 2:** `cd /Users/webcrab/Claude/kinoteka-react && npx vitest run src/features/catalog/SearchResults.test.tsx` → FAIL.
- [ ] **Step 3:** реализовать.
- [ ] **Step 4:** тот же запуск → PASS.
- [ ] **Step 5:** коммит «Поиск по каталогу и TMDB».

---

### Task 13: Страница фильма или сериала

**Files:**
- Create:
  - `src/features/title/TitlePage.tsx`, `TitleHeader.tsx`, `KindSelect.tsx`, `StatusPicker.tsx`, `TagPicker.tsx`, `Credits.tsx`;
  - `src/shared/ui/Avatar.tsx`, `Skeleton.tsx`.
- Modify: `src/app/SheetHost.tsx` — `/movie/:id` и `/tv/:id` → `<TitlePage key={path} media={…} id={…} />`.
- Test: `src/features/title/TitlePage.test.tsx`.

**Interfaces:**
- Consumes:
  - рецепты, `commitMessage`, `allTags`, `statusInfo`, `KIND_NAMES` — задача 2;
  - `useTitleDetails` — задача 9;
  - `useSheetNav`, `NavRow`, `ConfirmButton` — задача 10;
  - `Poster`, `StatusIcon`, `Chip`, `TitleCard` — задача 11.
- Produces:
  - `export function TitlePage(props: { media: Media; id: number }): JSX.Element;`
  - `export function Avatar(props: { person: PersonRef }): JSX.Element;` — строки 99–100 и 288;
  - `export function Skeleton(props: { lines?: number; testId?: string }): JSX.Element;`

Поведение:
- **Базовая запись** берётся из каталога, иначе из `history.state.item`, иначе из `details.item`.
  - Если записи нет ни там, ни там: без ключа TMDB — «Нужен ключ TMDB», при ошибке — текст ошибки, иначе скелетон.
- **Тип** — `<select>` (строки 82–83 и 303).
  - У сохранённого фильма: `change(setKind(…), commitMessage.kind(title))`.
  - У несохранённого: локальное состояние до выбора статуса.
- **Статус** — пять кнопок `.st` (строки 78–80, 84, 306). Выбор → `change(setStatus(base, s, kind, now), commitMessage.status(name, title))` и тост `«${title}» → ${name}`.
- **Описание** — `item.overview`, иначе из деталей.
- **Теги** — строки 307–310, 316–318 и 331–334; «Изменить теги» (если теги есть) → `open('/tags')`.
- **Блоки из TMDB** «Режиссёр» или «Создатели», «В ролях», «Похожее» — строки 340–349.
  - «Похожее» — `TitleCard mini showStatus`.
  - Пока данные грузятся — `<Skeleton testId="credits-skeleton" />`; ошибка — текстом.
- **Низ страницы** — `NavRow`:
  - ссылка «TMDB» на `https://www.themoviedb.org/{media}/{id}`;
  - у сохранённого — `ConfirmButton` «Удалить» / «Точно удалить?» → `change(removeItem(id), commitMessage.remove(title))`, тост «Удалено», затем `depth > 1 ? back() : close()`.

- [ ] **Step 1:** написать падающие тесты.

```ts
it('shows an unsaved title from history state with the tags hint');   // «Сначала выберите статус — потом можно ставить теги.»
it('choosing a status adds the title and keeps the page open');
// в каталоге status 'liked', есть added и updated; тост «Матрица: Перезагрузка» → Топчик; заголовок на месте;
// backend.remote.log() содержит 'Топчик: Матрица: Перезагрузка'
it('a kind change of a saved title is saved');   // в логе 'kind: Матрица'
it('the kind chosen before saving is used when adding');
it('toggles tags and adds a new one');   // ввод «  #новый » → чип «новый» нажат, в catalog.tags есть «новый», в логе '+#новый: Матрица'
it('«Изменить теги» opens the tag manager');   // путь /kinoteka/tags, history.state.depth === 2
it('shows directors, cast and similar from TMDB');
// «Режиссёр», «Лана Вачовски», «Нео», в «Похожее» 3 карточки;
// строка 'The Matrix · 1999 · фантастика, боевик · 2 ч 16 мин · ★ 8.2'
it('shows the skeleton while details load');
it('deletes after confirmation and goes back');   // «Удалить» → «Точно удалить?» → тост «Удалено»
it('a direct link without a TMDB key says «Нужен ключ TMDB»');
it('a direct link to an unknown id shows «TMDB: ошибка 404»');
it('series show «Создатели»');
```

- [ ] **Step 2:** `cd /Users/webcrab/Claude/kinoteka-react && npx vitest run src/features/title` → FAIL.
- [ ] **Step 3:** реализовать.
- [ ] **Step 4:** тот же запуск → PASS.
- [ ] **Step 5:** коммит «Страница фильма».

---

### Task 14: Страница человека

**Files:**
- Create: `src/features/person/PersonPage.tsx`.
- Modify: `src/app/SheetHost.tsx` — `/person/:id`.
- Test: `src/features/person/PersonPage.test.tsx`.

**Interfaces:**
- Consumes: `usePersonPage` (задача 9), `TitleCard` (задача 11), `Skeleton` (задача 13), `NavRow` (задача 10), `useCatalog` (задача 9).
- Produces: `export function PersonPage(props: { id: number }): JSX.Element;` — строки 356–379 старого файла; фильмография — `TitleCard mini showStatus`.

- [ ] **Step 1:** написать падающие тесты.

```ts
it('shows the name, the birth line and the bio');   // «Киану Ривз», «1964 г. р. · Бейрут, Ливан»
it('counts titles from the catalog');   // «В ваших списках: 1» — Матрица
it('puts the bigger section first');   // «Актёр · 2» раньше «Режиссёр · 1»
it('opens a title from the filmography');   // путь /kinoteka/movie/604, history.state.depth === 2
it('shows the skeleton while loading and the error text on failure');
```

- [ ] **Step 2:** `cd /Users/webcrab/Claude/kinoteka-react && npx vitest run src/features/person` → FAIL.
- [ ] **Step 3:** реализовать.
- [ ] **Step 4:** тот же запуск → PASS.
- [ ] **Step 5:** коммит «Страница человека».

---

### Task 15: Менеджер тегов

**Files:**
- Create: `src/features/tags/TagsPage.tsx`.
- Modify: `src/app/SheetHost.tsx` — `/tags`, lazy.
- Test: `src/features/tags/TagsPage.test.tsx`.

**Interfaces:**
- Consumes: `renameTag`, `deleteTag`, `cleanTag`, `allTags`, `commitMessage` (задача 2); `renameInView` (задача 3); `useViewState`, `useCatalog`, `useServices` (задача 9); `NavRow`, `Button` (задача 10).
- Produces: `export default function TagsPage(): JSX.Element;` — строки 399–416 старого файла. Переименование: сначала `setView(renameInView(…))`, потом `change(renameTag(…))`, иначе `pruneView` выкинет старое название из фильтра раньше.

- [ ] **Step 1:** написать падающие тесты.

```ts
it('lists tags with counts');   // пересмотреть 2, с друзьями 2, однажды 0
it('rename merges into an existing tag');
// «с друзьями» → «пересмотреть»: у «Бойцовского клуба» один тег;
// в логе 'rename #с друзьями → #пересмотреть'; тост «с друзьями» → «пересмотреть»
it('rename updates the tag filter selection');
it('delete asks with the count first');   // «Снять с 2 и удалить?»; для «однажды» — «Точно удалить?»; тост «Тег «однажды» удалён»
```

- [ ] **Step 2:** `cd /Users/webcrab/Claude/kinoteka-react && npx vitest run src/features/tags` → FAIL.
- [ ] **Step 3:** реализовать.
- [ ] **Step 4:** тот же запуск → PASS.
- [ ] **Step 5:** коммит «Менеджер тегов».

---

### Task 16: Вход, настройки и выход

**Files:**
- Create: `src/features/auth/AuthGate.tsx`, `LoginSheet.tsx`, `src/features/settings/SettingsPage.tsx`, `PasswordFileForm.tsx`, `src/shared/lib/download.ts`.
- Modify: `src/app/App.tsx` — рендерит `AuthGate`; `src/app/SheetHost.tsx` — `/settings`, lazy.
- Test: `src/features/auth/AuthGate.test.tsx`, `src/features/settings/SettingsPage.test.tsx`.

**Interfaces:**
- Consumes: `seal`, `unseal` (задача 6); `Backend.testPassword`, а в тестах `FAKE_PASSWORD` (задача 8); сервисы (задача 9); `Sheet`, `NavRow`, `ConfirmButton`, `useSheetNav` (задача 10).
- Produces:
  - `export function downloadText(name: string, text: string, type?: string): void;`
  - `export function AuthGate(): JSX.Element | null;`
  - `export default function SettingsPage(): JSX.Element;`

**`AuthGate`** (строки 494–499):
- если `cfg.tmdb && cfg.gh` → `catalog.refresh()`;
- иначе `backend.accessBox()`:
  - файл есть → `LoginSheet` (строки 438–453, грузится через `React.lazy`); если есть `backend.testPassword` — подсказка «Тестовый режим — пароль: …»;
  - файла нет → `open('/settings')`;
- срабатывает заново при каждой смене ключей.

**`SettingsPage`** (строки 455–492):
- «Сохранить» — `{ tmdb: trim, gh: trim, repo: trim || DEFAULT_REPO }`, тост «Сохранено», закрыть.
- «Скачать каталог» → `downloadText('kinoteka-YYYY-MM-DD.json', JSON.stringify(catalog, null, 1))`.
- «Теги» → `open('/tags')`.
- Форма файла входа:
  - пароль от 10 символов; при несовпадении — «Пароли не совпадают»; во время работы — «Шифрую…»;
  - `downloadText('access.json', JSON.stringify(box, null, 1) + '\n')`;
  - итоговый текст — строка 491.
- «Выйти на этом устройстве» через `ConfirmButton` («Точно выйти?»):
  - `config = { tmdb: '', gh: '', repo }` (репозиторий остаётся), `catalog.reset()`, `clearTmdbCache()`;
  - тост «Вы вышли», закрыть.

- [ ] **Step 1:** написать падающие тесты.

```ts
it('without keys shows the login when access.json exists, settings otherwise');
it('a wrong password says «Неверный пароль»');
it('the test password logs in and refreshes');   // cfg из фикстуры, тост «Вход выполнен»
it('«Ввести ключи вручную» opens the settings');
it('save trims the values and falls back to the default repo');
it('export downloads kinoteka-<date>.json');   // vi.mock для download
it('password file: the mismatch message, then access.json that opens with the new password');
it('logout needs two clicks and clears keys, catalog and the TMDB cache');
```

- [ ] **Step 2:** `cd /Users/webcrab/Claude/kinoteka-react && npx vitest run src/features/auth src/features/settings` → FAIL.
- [ ] **Step 3:** реализовать.
- [ ] **Step 4:** тот же запуск → PASS; затем `npm run check` → PASS.
- [ ] **Step 5:** коммит «Вход, настройки и выход».

---

### Task 17: PWA, сборка и бюджет

**Files:**
- Create: `vite-plugins/index.ts`, `scripts/check-size.mjs`.
- Modify: `vite.config.ts`, `index.html`.

**Interfaces — Produces:**
- `accessJson(): Plugin` — только при сборке с `VITE_BACKEND=real` кладёт `deploy/access.json` в `dist/access.json`.
- `preconnect(): Plugin` — добавляет `<link rel="preconnect" crossorigin>`:
  - к `https://image.tmdb.org`, если `VITE_IMAGES=cdn`;
  - к `https://api.themoviedb.org`, если `VITE_BACKEND=real`.
- `scripts/check-size.mjs <dir>`:
  - считает gzip стартовых JS (entry и modulepreload из `index.html`) и CSS;
  - падает, если JS больше 122 880 байт или CSS больше 15 360 байт;
  - падает, если в `dist` есть строки `kinoteka-test` или `kt-dev.`: значит, fake-бэкенд попал в сборку.

Настройки `VitePWA`:
- `registerType: 'autoUpdate'`, `injectRegister: 'script-defer'`.
- Манифест: значения из старого `manifest.webmanifest`, плюс `lang: 'ru'`, `start_url` и `scope` — `/kinoteka/`, иконки из `public/`.
- Workbox:
  - `globPatterns: ['**/*.{js,css,html,svg,png,woff2}']`;
  - `globIgnores: ['**/access.json', '**/*-{latin-ext,cyrillic-ext,greek,greek-ext,vietnamese}-*.woff2']`;
  - `navigateFallback: 'index.html'`;
  - runtime-кеш для `https://image.tmdb.org/t/p/`: CacheFirst, имя `tmdb-images`, 800 записей, 60 дней, `cacheableResponse: { statuses: [200] }`.

- [ ] **Step 1:** `cd /Users/webcrab/Claude/kinoteka-react && npm run build && npm run size` → PASS, вывод размеров. Ожидание: JS около 100 КБ, CSS меньше 15 КБ.
- [ ] **Step 2:** `ls /Users/webcrab/Claude/kinoteka-react/dist` → есть `index.html`, `404.html`, `sw.js`, `manifest.webmanifest`, `access.json`.
- [ ] **Step 3:** `cd /Users/webcrab/Claude/kinoteka-react && npm run build:e2e`. В `dist-e2e` нет `access.json`, в `dist-e2e/index.html` нет preconnect к TMDB.
- [ ] **Step 4:** `cd /Users/webcrab/Claude/kinoteka-react && npm run check` → PASS.
- [ ] **Step 5:** коммит «PWA, сборка и проверка размера».

---

### Task 18: E2E

**Files:**
- Create: `playwright.config.ts`, `e2e/fixtures.ts`, `e2e/catalog.spec.ts`, `e2e/navigation.spec.ts`, `e2e/login.spec.ts`, `e2e/offline.spec.ts`.

**Interfaces — Produces:**
- Конфиг Playwright:
  - `testDir: 'e2e'`;
  - `webServer: { command: 'npm run build:e2e && npm run preview:e2e', url: 'http://localhost:4173/kinoteka/', reuseExistingServer: !process.env.CI }`;
  - `use: { baseURL: 'http://localhost:4173/kinoteka/', channel: process.env.CI ? undefined : 'chrome', serviceWorkers: 'block' }`;
  - проекты `desktop` (1280×800) и `mobile` (390×844).
- `e2e/fixtures.ts`:
  - `test` с контекстом, в котором всё, что не `http://localhost:4173`, получает `abort()`;
  - `login(page)` вводит `kinoteka-test`.

- [ ] **Step 1:** написать тесты.

```ts
test('search → add to Топчик → visible in the tab');
test('the tag filter shows only tagged titles; switching status resets it');
test('movie → actor → movie → Назад → Закрыть; browser back does not reopen');
test('a direct link to /kinoteka/movie/603 survives a reload');
test('a wrong password, then the test password');
// offline.spec.ts, test.use({ serviceWorkers: 'allow' }):
test('a second launch offline shows the catalog and a direct link');
// дождаться готового SW → reload → setOffline(true) → reload → видна «Матрица»; goto('movie/603') → заголовок «Матрица»
```

- [ ] **Step 2:** `cd /Users/webcrab/Claude/kinoteka-react && npx playwright test` → все тесты проходят в обоих проектах.
- [ ] **Step 3:** коммит «E2E-тесты на подставных данных».

---

### Task 19: CI и README

**Files:**
- Create: `.github/workflows/ci.yml`.
- Modify: `README.md`.

**Interfaces — Produces:**
- `ci.yml`, на любой push:
  - `actions/checkout@v4`;
  - `actions/setup-node@v4` (Node 24, кеш npm);
  - `npm ci`, `npm run check`, `npm run build`, `npm run size`;
  - `npx playwright install --with-deps chromium`, `npm run e2e`.
- `ci.yml`, только на `main` — дополнительно:
  - `actions/upload-pages-artifact@v3` с `dist`;
  - job `deploy` с `actions/deploy-pages@v4`: `permissions: { pages: write, id-token: write }`, `environment: github-pages`, `concurrency: pages`.
- README: что это за сайт, режимы `fake` и `real`, команды, как публикуется, где лежит `access.json`.

- [ ] **Step 1:** узнать последние мажорные версии actions (`gh api repos/actions/checkout/releases/latest --jq .tag_name`, так же для `setup-node`, `upload-pages-artifact`, `deploy-pages`) и взять их, если они новее указанных. Написать `ci.yml` и README.
- [ ] **Step 2:** коммит «CI: проверки и публикация на Pages».
- [ ] **Step 3:** `git -C /Users/webcrab/Claude/kinoteka-react push -u origin react`.
- [ ] **Step 4:** найти прогон: `gh run list --repo web-crab/kinoteka --branch react --limit 1 --json databaseId --jq '.[0].databaseId'`.
- [ ] **Step 5:** в фоне `gh run watch <id> --repo web-crab/kinoteka --exit-status` → зелёный, job `deploy` пропущен.

---

### Task 20: Сверка вида и ревью

- [ ] **Step 1:** сверить вид со старым сайтом.
  - Старый — `kinoteka-test` (порт 8791). Если папки уже нет, создать её заново из `git show e9c42f6:index.html`, без `access.json`. В его localStorage `kt.data` положить `src/backend/fixtures/catalog.json`. Ключей там нет, поэтому блоков из TMDB старый сайт не покажет: их сверять по CSS старого файла (строки 96–103).
  - Новый — `kinoteka-dev`.
  - Скриншоты рядом: каталог, фильтр тегов, карточка фильма, человек, теги, настройки; ширина 390 и 1280 px.
  - Расхождения в цветах, шрифтах, размерах и отступах исправить.
- [ ] **Step 2:** доступность — skill design:accessibility-review по новому сайту. Найденное исправить; поведенческие правки — с тестом.
- [ ] **Step 3:** отзывчивость — skill smooth-ux:smooth-ux в режиме ревью: каждое нажатие отвечает, есть скелетоны, анимации только через transform и opacity. Найденное исправить.
- [ ] **Step 4:** ревью всей ветки — skill superpowers:requesting-code-review. Исправить подтверждённое.
- [ ] **Step 5:** `cd /Users/webcrab/Claude/kinoteka-react && npm run check && npm run build && npm run size && npx playwright test` → PASS.
- [ ] **Step 6:** коммит «Правки после сверки и ревью»; пуш ветки `react`; CI зелёный.

---

### Task 21: Переключение (только после «да» пользователя)

- [ ] **Step 1:** показать пользователю новый сайт (`kinoteka-dev`) и спросить, переключаем ли. Дальше — только после явного «да».
- [ ] **Step 2:** запасная ветка с тем, что опубликовано сейчас: `git -C /Users/webcrab/Claude/kinoteka fetch origin`, затем `git -C /Users/webcrab/Claude/kinoteka push origin origin/main:refs/heads/legacy-site`.
- [ ] **Step 3:** переключить публикацию: `gh api -X PUT repos/web-crab/kinoteka/pages -f build_type=workflow`. Проверка: `gh api repos/web-crab/kinoteka/pages --jq .build_type` → `workflow`.
- [ ] **Step 4:** отправить ветку в `main` на GitHub прямо из worktree, не трогая общую папку: `git -C /Users/webcrab/Claude/kinoteka-react push origin react:main`. Это fast-forward. Если GitHub отказал, значит `main` ушёл вперёд: остановиться и спросить пользователя.
- [ ] **Step 5:** дождаться прогона на `main` (`gh run watch <id> --repo web-crab/kinoteka --exit-status` в фоне) → deploy зелёный.
- [ ] **Step 6:** проверить живой сайт `https://web-crab.github.io/kinoteka/` в браузере Claude — только чтением: счётчики вкладок, карточка фильма с актёрами, поиск. localStorage не читать и не выводить.
- [ ] **Step 7:** убрать за собой.
  - Если `git -C /Users/webcrab/Claude/kinoteka status --short` пуст: `git -C /Users/webcrab/Claude/kinoteka merge --ff-only origin/main`, затем `npm ci --prefix /Users/webcrab/Claude/kinoteka`. Если там чужие изменения — не трогать и сказать пользователю.
  - В launch.json убрать `kinoteka` и `kinoteka-test`, а `kinoteka-dev` направить на `/Users/webcrab/Claude/kinoteka`.
  - `git -C /Users/webcrab/Claude/kinoteka worktree remove /Users/webcrab/Claude/kinoteka-react`.
  - Обновить память `kinoteka-catalog.md`: стек, команды, режим fake, публикация.

**Откат:** `gh api -X PUT repos/web-crab/kinoteka/pages -f build_type=legacy -f "source[branch]=legacy-site" -f "source[path]=/"`. Старый сайт вернётся без изменений в `main`.
