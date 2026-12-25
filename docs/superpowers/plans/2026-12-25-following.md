# «Ждётся» Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Сайт сам показывает, что из любимых сериалов и ожидаемых фильмов вышло, выйдет или объявлено: список «Ждётся», плашки на карточках, новое первым в карусели, «Следить» в окне.

**Architecture:** Задача раз в день в репозитории с данными читает `data.json` и `imdb.json`, спрашивает TMDB про записи под слежкой и пишет `follow.json`; сайт забирает его как память IMDb. Одна чистая логика (`src/shared/follow`) у задачи, сайта и фейкового бэкенда: `datesOf` (что TMDB знает о датах) → `newsOf` (что из этого вышло, впереди, без даты на сегодня). Каталог хранит только два поля записи: `follow` и `seen`.

**Tech Stack:** как в проекте — TypeScript, React 19, TanStack Query/Router, Vitest, Playwright; задача — Node 24 без пакетов.

**Spec:** `docs/superpowers/specs/2026-12-25-following-design.md`. Макет варианта Б — `/Users/webcrab/Claude/kinoteka/.claude/mockups/tracking.html` (в git его нет).

## Global Constraints

- Правила проекта — `CLAUDE.md`: комментарии по-русски, тесты первыми для логики, данных и навигации; вид тестами не проверять; анимации только `transform` и `opacity`; цвета — `mauve` и `accent`.
- Ни тесты, ни dev-сервер не ходят в `api.themoviedb.org` и `api.github.com`. Новому запросу TMDB — фикстура.
- Файлы, которые импортирует задача (`src/shared/follow/{news,rule,job}.ts`), пишут пути импорта с `.ts` и берут из остального сайта только типы — как `src/shared/memory/build.ts`.
- Задача не пишет `data.json`. Браузер не спрашивает TMDB про каталог.
- `FRESH = 60` дней: старше — не `now`. Проверка sha файла — не чаще раза в 6 часов.
- Спецвыпуски (сезон 0) не в счёт. «Returning Series» ничего не значит.
- Отметок просмотра, календаря, уведомлений, новой части серии фильмов нет.
- Подписи: список «Ждётся», выключатель «Следить»; плашки «Новый сезон», «Новая серия», «Вышел», «Трейлер», «Закрыт», «Без даты».
- Поменял, что возвращает маппер окна, — поднять `VERSION` в `src/app/queryCache.ts` и отпечаток в его тесте.
- Коммиты по-русски, в ветке `claude/following`; перед каждым — `npm run check`. Не пушить.
- Видимое (задачи 8–11) — проверить глазами на скриншоте dev-сервера (свой порт, `.claude/launch.json`, не коммитить) и показать пользователю.

## Review Focus

1. Сериал, у которого TMDB завёл сезон без серий и без даты, а потом убрал его: `later` исчезает, новое не зажигается (задача 1).
2. Запись под слежкой, на которую TMDB ответил ошибкой: в файле остаётся прошлая новость, а не пусто (задача 3).
3. Каталог без `follow.json` (задача ещё не поставлена) или с файлом другой версии: сайт как сегодня, «Ждётся» пуст, ничего не падает (задача 5).
4. Пользователь выключил «Следить» у сериала из «Топчика», а файл ещё вчерашний: запись уходит из списка и карусели сразу, не через сутки (задача 6).
5. Запись без `updated` и `added` (старые импорты) с `now`: считается новой один раз и гаснет по открытию окна (задача 2).

---

### Task 1: Даты и новости

**Files:**
- Create: `src/shared/follow/news.ts`, `src/shared/follow/news.test.ts`
- Modify: `src/shared/tmdb/types.ts` (в `release_dates.results[].release_dates[]` добавить `type?: number; release_date?: string`; в `TmdbVideo` — `published_at?: string`, если нет)

**Interfaces:**
- Produces:

```ts
export const FRESH = 60;
export interface Ep { season: number; episode: number; day: string; finale?: true }
/** Что TMDB знает о датах записи; от сегодняшнего дня не зависит. */
export interface Dates {
  last?: Ep; next?: Ep;
  /** Сезоны без нулевого: номер и день премьеры, null — дня нет. */
  seasons?: { n: number; day: string | null }[];
  cinema?: string; digital?: string;
  /** День последнего трейлера. */
  trailer?: string;
  status?: string;
}
export type NowKind = 'episode' | 'season' | 'finale' | 'digital' | 'cinema' | 'trailer' | 'ended';
export interface Now { kind: NowKind; day: string; season?: number; episode?: number }
export interface Next { kind: 'episode' | 'season' | 'cinema' | 'digital'; day: string; season?: number; episode?: number; moved?: true }
export interface Later { kind: 'season' | 'film'; season?: number }
export interface News { now?: Now; next?: Next; later?: Later; unreleased?: true; status?: string }
export function datesOf(media: Media, raw: TmdbDetails): Dates;
export function newsOf(media: Media, dates: Dates, today: string): News;
/** День через `days` от `day`: «2026-12-25», 60 → «2027-02-23». */
export function addDays(day: string, days: number): string;
```

- [ ] **Step 1: Тесты `datesOf`** — сырой ответ собирается в `Dates`:
  - сериал: `last_episode_to_air {season_number:3, episode_number:5, air_date:'2026-12-23', episode_type:'standard'}` → `last: {season:3, episode:5, day:'2026-12-23'}`; `episode_type:'finale'` → `finale: true`; серия без `air_date` → `last` нет;
  - `seasons: [{season_number:0,…},{season_number:1, air_date:'2024-01-01'},{season_number:4, air_date:null}]` → `[{n:1, day:'2024-01-01'},{n:4, day:null}]`;
  - фильм: `release_dates.results` двух стран с типами 1, 3, 4 → `cinema` — самая ранняя среди типов 2 и 3 (дата обрезана до дня), `digital` — самая ранняя типа 4; тип 1 (премьера на фестивале) не в счёт; нет `release_dates` → `cinema` из `release_date`, если он есть;
  - `videos.results`: берётся самый поздний `published_at` среди `type: 'Trailer'`, тизеры не в счёт.
- [ ] **Step 2: Тесты `newsOf`**, `today = '2026-12-25'`:
  - `last {3,5,'2026-12-23'}`, `next {3,6,'2026-12-28'}` → `now {kind:'episode', season:3, episode:5, day:'2026-12-23'}`, `next {kind:'episode', season:3, episode:6, day:'2026-12-28'}`;
  - `last` с `finale` → `now.kind === 'finale'`; `last.episode === 1` → `'season'`;
  - `last.day = '2026-10-01'` (старше 60 дней) → `now` нет;
  - `last.season = 3`, `seasons` с `{n:4, day:'2027-01-14'}` и без `next` → `next {kind:'season', season:4, day:'2027-01-14'}`; с `{n:4, day:null}` → `later {kind:'season', season:4}`; день сезона 4 в прошлом и серий нет → ни `next`, ни `later`;
  - сериал без `last` → `unreleased: true`; с `seasons [{n:1, day:null}]` → ещё `later {kind:'season', season:1}`;
  - фильм `cinema '2027-10-01'` → `unreleased: true`, `next {kind:'cinema', day:'2027-10-01'}`; `cinema '2026-12-17'`, `digital '2027-02-03'` → `now {kind:'cinema', day:'2026-12-17'}`, `next {kind:'digital', day:'2027-02-03'}`, `unreleased` нет; `digital '2026-12-22'` → `now.kind === 'digital'`; фильм без дат → `unreleased: true`, `later {kind:'film'}`;
  - `trailer '2026-12-20'` без другого `now` → `now {kind:'trailer', day:'2026-12-20'}`; при `now` серии от 23.12 остаётся серия; трейлер от 24.12 при серии от 23.12 → трейлер;
  - `status` переходит в `News.status` как есть (нужен задаче для «Закрыт»).
- [ ] **Step 3:** `npx vitest run src/shared/follow/news.test.ts` — падает: модуля нет.
- [ ] **Step 4:** Написать `datesOf`, `newsOf`, `addDays`. Сравнение дней — строками «ГГГГ-ММ-ДД».
- [ ] **Step 5:** Тесты зелёные. Коммит: «Ждётся: даты TMDB и новости записи».

### Task 2: Правило слежки, «новое», порядок, правки каталога

**Files:**
- Create: `src/shared/follow/rule.ts`, `src/shared/follow/rule.test.ts`
- Modify: `src/shared/domain/types.ts` (в `Item`: `follow?: boolean; seen?: string`), `src/shared/domain/catalog.ts` и его тест

**Interfaces:**
- Consumes: `News` (задача 1).
- Produces:

```ts
/** Под слежкой ли запись: слово пользователя, иначе сериал «Топчика» или невышедшее. */
export function follows(item: Item, unreleased: boolean): boolean;
/** Новое: есть `now` позже `seen`, а без него — позже дня `updated` или `added`. */
export function isNew(item: Item, news: News | undefined): boolean;
export const hasNews = (n: News | undefined): boolean; // есть now, next или later
export interface Waiting { item: Item; news: News; fresh: boolean }
/** Список «Ждётся»: новое (свежее выше), с датой (ближайшее выше), без даты. */
export function waiting(items: readonly Item[], titles: Readonly<Record<string, News>>): Waiting[];
// catalog.ts
export function setFollow(base: Item, follow: boolean, kind: Kind, now: string): Recipe;
export function markSeen(id: string, day: string): Recipe;
```

- [ ] **Step 1: Тесты `rule`**:
  - `follows`: tv + `liked` → да; tv + `later` → нет; фильм + `liked` → нет; любой при `unreleased` → да; `follow: false` у tv `liked` → нет; `follow: true` у фильма `later` → да;
  - `isNew`: `now.day '2026-12-23'`, `seen '2026-12-23'` → нет; `seen '2026-12-18'` → да; без `seen`, `updated '2026-11-01T…'` → да; `updated '2026-12-24T…'` → нет; без `seen`, `updated`, `added` → да; без `now` → нет;
  - `waiting`: записи не под слежкой и без новостей не входят; порядок — новые по `now.day` убыв., затем по `next.day` возр., затем `later`; запись с `follow: false` не входит, даже если в файле есть.
- [ ] **Step 2: Тесты правок**: `setFollow` у записи каталога пишет `follow`, а если значение совпало с `follows(item, false)` без поля — поле удаляется; у записи не из каталога создаёт её со `status: 'later'`, `follow: true`, `added` и `updated` = `now`; `markSeen` пишет `seen` и не трогает `updated`; записи нет — ничего.
- [ ] **Step 3:** Запуск — падают. **Step 4:** Написать. **Step 5:** Зелёные; коммит «Ждётся: правило слежки и правки каталога».

### Task 3: Логика задачи

**Files:**
- Create: `src/shared/follow/job.ts`, `src/shared/follow/job.test.ts`

**Interfaces:**
- Consumes: `datesOf`, `newsOf`, `follows`, `hasNews`; `readMemory` и `Memory.title(item)` из `src/shared/memory/memory.ts`.
- Produces:

```ts
export interface FollowFile { v: 1; date: string; titles: Record<string, News> }
/** Записи не из памяти IMDb, которые уже вышли: о них больше не спрашивают. */
export interface ReleasedFile { v: 1; ids: string[] }
export function readFollow(raw: unknown): FollowFile | null; // не объект или v ≠ 1 → null
/** Ответ TMDB о записи со всем нужным; 429 — ждать `Retry-After` и повторить до 10 раз. */
export function tmdbDetails(media: Media, id: number, key: string, send: typeof fetch,
  opts?: { wait?: (ms: number) => Promise<void> }): Promise<TmdbDetails>;
/** Вчерашняя новость в сегодняшней: перенос даты и «Закрыт». */
export function withPast(news: News, prev: News | undefined, today: string): News;
export function buildFollow(parts: {
  catalog: Catalog; inMemory(item: Item): boolean;
  prev: FollowFile | null; released: ReleasedFile | null; today: string;
  ask(item: Item): Promise<TmdbDetails>;
}): Promise<{ file: FollowFile; released: ReleasedFile; asked: number; failed: number }>;
```

- `tmdbDetails`: путь `/movie/{id}?append_to_response=release_dates,videos` или `/tv/{id}?append_to_response=videos`, `language=ru-RU`; ключ v4 (`eyJ…`) — Bearer, v3 — `api_key`, как `tmdbFind` в `src/shared/memory/links.ts`.
- `buildFollow` спрашивает: записи, у которых `follows(item, false)`; и записи без явного `follow: false`, которых нет в памяти и нет в `released.ids`. Вторые после ответа: `unreleased` — в файл; иначе id — в `released`. В файл идут только записи с `hasNews` или `unreleased`. Запросы — по 8 одновременно.
- `withPast`: `prev.next` того же `kind` с другим днём, и новый день ещё впереди → `moved: true`; `prev.next.moved` сохраняется, пока день тот же. `prev.status` не «Ended»/«Canceled», а новый — да → `now {kind:'ended', day: today}`, если нет `now` свежее; `prev.now.kind === 'ended'` живёт `FRESH` дней.

- [ ] **Step 1: Тесты** (`ask` — заглушка, сети нет):
  - каталог: tv `liked` (в памяти), фильм `later` не в памяти и невышедший, фильм `later` не в памяти и вышедший, tv `liked` с `follow:false`, фильм `later` в памяти → спрошены первые три; в файле первые два; третий в `released.ids`; четвёртого и пятого не спрашивали;
  - второй прогон с тем же `released` третьего не спрашивает;
  - `ask` бросил у первого → в файле его запись из `prev`, `failed === 1`;
  - `withPast`: перенос (`'2027-03-12'` → `'2027-10-01'`) даёт `moved`; тот же день — `moved` из `prev`; статус «Returning Series» → «Canceled» даёт `now.kind 'ended'` с `day === today`; через 61 день его нет;
  - `tmdbDetails`: первый ответ 429 с `Retry-After: 2` → `wait(2000)` и второй запрос; 404 → ошибка; v4-ключ уходит заголовком, v3 — параметром;
  - `readFollow`: `null`, `{v:2}`, строка → `null`.
- [ ] **Step 2:** падают. **Step 3:** написать. **Step 4:** зелёные. **Step 5:** коммит «Ждётся: сборка файла follow.json».

### Task 4: Скрипт и шаблон задачи

**Files:**
- Create: `scripts/follow.ts`, `scripts/follow.yml`

- [ ] **Step 1:** `scripts/follow.ts`: `node scripts/follow.ts follow.json [--catalog=data.json] [--memory=imdb.json] [--released=follow-released.json]`. Читает файлы; нет `imdb.json` — невышедшее искать не по чему: записи «не из памяти» не спрашивать вовсе (`inMemory` всегда `true`) и сказать об этом в выводе. Зовёт `buildFollow` с `tmdbDetails(…, process.env.TMDB_KEY, fetch)`, пишет оба файла, печатает: сколько под слежкой, спрошено, не ответило, с новостями. Без `TMDB_KEY` или без пути — строка об использовании и код 1.
- [ ] **Step 2:** `scripts/follow.yml` по образцу `scripts/imdb-memory.yml`: имя «Following», cron `0 5 * * *` и `workflow_dispatch`, `concurrency: group: following`, лимит 15 минут, шаг `node site/scripts/follow.ts follow.json`, коммит `follow.json` и `follow-released.json` сообщением «Ждётся: $(date -u +%Y-%m-%d)», `git pull --rebase` перед `git push`. В шапке — куда положить копию и что нужен тот же секрет `TMDB_KEY`.
- [ ] **Step 3:** `node scripts/follow.ts` → строка об использовании, код 1 (проверяет, что Node читает все импорты с `.ts`).
- [ ] **Step 4:** `npm run check`; коммит «Ждётся: задача и её шаблон».

### Task 5: Файл на сайте

**Files:**
- Modify: `src/shared/github/client.ts` и тест, `src/shared/memory/store.ts`, `src/app/services.ts`, `src/backend/fake.ts` и тест
- Create: `src/shared/follow/queries.ts`, `src/shared/follow/queries.test.ts`

**Interfaces:**
- Produces:

```ts
// GithubClient
follow(known?: string): Promise<{ sha: string; text: string | null } | null>; // как imdb(), файл follow.json
// store.ts
export function idbMemoryDisk(prefix: string, name?: string): MemoryDisk; // ключ `${prefix}${name ?? 'imdb'}`
// Services
followDisk: MemoryDisk; // idb `${prefix}follow` или inMemoryDisk()
// queries.ts
export function followOptions(github: GithubClient | null, disk: MemoryDisk, repo: string); // ключ ['follow', repo]
export function useFollowFile(): { file: FollowFile | null; settled: boolean };
```

- В `client.ts` тело `imdb` вынести в общий помощник по имени файла; `imdb` и `follow` зовут его.
- Фейк: `follow()` каждый раз собирает файл `buildFollow` из своего текущего каталога, фейковой памяти и своих фикстур TMDB (`ask` — его же `details`), `today` — сегодня; sha — от текста. Поэтому в dev и e2e «Следить» видно в списке сразу.
- `followOptions`: как `memoryOptions`, но порог 6 часов (`staleTime` тоже), разбор — `readFollow`; 404 → `disk.drop()` и `null`; ошибка сети → сохранённая копия.

- [ ] **Step 1: Тесты** `queries.test.ts` по образцу тестов `memoryOptions`: свежая копия (5 ч) — GitHub не спрошен; копия 7 ч и тот же sha — текст с диска, `checked` обновлён; новый sha — новый текст на диске; 404 — `null` и диск пуст; сеть упала — копия; файл `{v:2}` — `null`. Тест клиента: `follow()` просит `…/contents/follow.json`. Тест фейка: после `setFollow(…true)` у фильма с датой впереди `follow()` отдаёт его запись.
- [ ] **Step 2:** падают. **Step 3:** написать. **Step 4:** зелёные. **Step 5:** коммит «Ждётся: сайт забирает follow.json».

### Task 6: Хук и новости на карточке

**Files:**
- Create: `src/shared/follow/text.ts`, `src/shared/follow/text.test.ts`, `src/shared/following.ts`, `src/shared/following.test.tsx`
- Modify: `src/shared/domain/card.ts` и тест, `src/shared/cards.ts` и тест

**Interfaces:**
- Consumes: `useFollowFile`, `waiting`, `isNew`, `follows`.
- Produces:

```ts
// text.ts
export interface CardNews { badge: string; tone: 'new' | 'date' | 'none'; line: string }
/** `fresh` — событие ещё не видели: коралловая плашка `now`; иначе плашка даты или «Без даты». */
export function newsText(news: News, fresh: boolean, today: string): CardNews;
// card.ts
news?: CardNews;                                     // новое поле Card
export function withNews(card: Card, news: CardNews | undefined): Card;
// following.ts
export interface Following {
  list: readonly Waiting[];
  fresh: number;                         // сколько нового
  newsOf(id: string): News | undefined;
  /** Под слежкой ли: правило плюс «невышедшее» из файла. Работает и для записи не из каталога. */
  followed(item: Item): boolean;
  /** Невышедшие записи каталога: их нет в кубике, полках и случайной части карусели. */
  unreleased: ReadonlySet<string>;
  settled: boolean;
}
export function useFollowing(): Following;
```

- Тексты `newsText` (`today '2026-12-25'`, даты — `dayText`, сроки — `inDays` из `src/shared/domain/schedule.ts`):

| Новость | `badge` | `line` |
|---|---|---|
| `now` episode, fresh | «Новая серия» | «5 серия · 3 сезон» |
| `now` season | «Новый сезон» | «Начался 4 сезон» |
| `now` finale | «Новый сезон» | «3 сезон вышел целиком» |
| `now` digital / cinema | «Вышел» | «Вышел в цифре» / «Вышел в кино» |
| `now` trailer | «Трейлер» | «Новый трейлер» |
| `now` ended | «Закрыт» | «Сериал закрыт» |
| `next` episode | «28 дек.» | «6 серия · через 3 дня» |
| `next` season | «14 янв. 2027» | «4 сезон · через 20 дней» |
| `next` cinema / digital | дата | «В кино · …» / «В цифре · …»; с `moved` — «… · перенесён» |
| только `later` | «Без даты» | «Объявлен 4 сезон» / «Даты нет» |

  `tone`: `'new'` при `fresh`; иначе `'date'` у `next`, `'none'` у `later`. Не `fresh` и есть `now` без `next`/`later` → `tone 'none'`, `badge ''`, `line` — текст `now`.
- `useCards` добавляет `news` карточке записи, у которой `isNew` (только коралловое); остальное — список «Ждётся» сам (`withNews`).
- `useFollowing` считает всё от текущего каталога: выключили «Следить» — записи нет в `list` в тот же рендер.

- [ ] **Step 1: Тесты**: `newsText` — строки таблицы; `withNews` не меняет остальных полей; `useFollowing` (jsdom, фейковые сервисы): файл с двумя записями → `list` длины 2 и `fresh` 1; `setFollow(false)` у одной → `list` длины 1 без нового ответа GitHub; файла нет → пусто и `settled`; `followed` у записи не из каталога — `false`; `useCards`: у новой записи есть `news.tone === 'new'`, у увиденной нет.
- [ ] **Step 2:** падают. **Step 3:** написать. **Step 4:** зелёные. **Step 5:** коммит «Ждётся: хук и новости карточки».

### Task 7: Место «Ждётся» в адресе

**Files:**
- Modify: `src/shared/domain/place.ts` и `place.test.ts`

**Interfaces:**
- Produces: `CatalogSearch.wait?: true`, `CatalogPlace.wait?: true`, `export function pickWait(p: CatalogPlace): CatalogPlace`.

- [ ] **Step 1: Тесты**: `readCatalogSearch({wait: 1})`, `({wait: true})`, `({wait: '1'})` → `{wait: true}`; `toPlace({wait: true}, last)` → `{view: last, searching: false, q: '', wait: true}`; `top` рядом с `wait` побеждает; `toSearch(pickWait(p))` → `{wait: true}`; `withCatalog({wait: 1, sort: 'x'}, {st: 'later'})` → `{sort: 'x', st: 'later'}`; `listOf` и `tagOf` на этом месте → `null`; `pickList` с него — список без фильтров и порядка; `pickKind` не уводит с места.
- [ ] **Step 2:** падают. **Step 3:** написать (`isList` — `false`). **Step 4:** зелёные. **Step 5:** коммит «Ждётся: место в адресе».

### Task 8: Список и ссылка в колонке

**Files:**
- Create: `src/features/catalog/WaitList.tsx`, `src/features/catalog/WaitLink.tsx`
- Modify: `src/features/catalog/CatalogScreen.tsx` (ветка `wait` перед `top`), `src/features/catalog/StatusTabs.tsx` (на телефоне пятая ячейка: `grid-cols-5`), `src/features/catalog/Header.tsx`

- `WaitLink`: на компьютере строка под списками, в одной группе с «Топ-250»: значок, «Ждётся», коралловое число нового (нет нового — нет числа), счётчик записей. На телефоне — пятая ячейка нижней полосы с точкой нового. `PlaceLink to={pickWait(place)}`.
- `WaitList`: `PlaceTitle` «Ждётся» со счётчиком; сетка `CatalogGrid` из `useFollowing().list` → `useCards(items, показывая список записи в уголке)` → `withNews(card, newsText(news, fresh, dayOf(new Date())))`; порядок — как пришёл из `waiting`. Вкладок типа, чипов и порядка нет. Пусто: `EmptyState` «Пока нечего ждать» — «Сериалы из „Топчика“ попадают сюда сами. У остального нажмите „Следить“ в окне».
- Стрелки соседей в окне работают, как в списках (`state.list` даёт `CatalogGrid`).

- [ ] **Step 1:** Написать оба компонента и ветку экрана.
- [ ] **Step 2:** Свой dev-сервер на свободном порту; открыть `?wait=1`: в dev-каталоге уже есть `tv:100088` в «Напотом» — нажать «Следить» можно только после задачи 11, поэтому здесь проверить пустое состояние, строку колонки и полосу телефона (390×844) на скриншотах.
- [ ] **Step 3:** `npm run check`; коммит «Ждётся: список и ссылка в колонке».

### Task 9: Плашка на карточке

**Files:**
- Modify: `src/features/catalog/TitleCard.tsx`, при нужде `src/features/catalog/PosterInfo.tsx`

- `card.news` с `badge` — плашка на постере: `tone 'new'` — коралловая (`bg-accent`, белый текст), `'date'` и `'none'` — тёмная полупрозрачная. Место — верх постера с той стороны, где не стоит `CardCorner`; проверить соседство со знаком топа и наградой. Плашка — `span`, не кнопка и не ссылка.
- `card.news.line` непустая — она вместо `card.line` (первая строка под названием); вторая строка остаётся.
- В карточке `dimSeen` новое не приглушается.

- [ ] **Step 1:** Написать. **Step 2:** Скриншоты: список «Ждётся» с тремя видами плашек (после задачи 12 — на dev-каталоге; до неё — временно выставив `follow: true` записям через интерфейс нельзя, поэтому этот шаг закрывается вместе с шагом 3 задачи 12). **Step 3:** `npm run check`; коммит «Ждётся: плашка на карточке».

### Task 10: Главная и кубик

**Files:**
- Modify: `src/shared/domain/shelves.ts` и `shelves.test.ts`, `src/shared/home.ts`, `src/features/catalog/Carousel.tsx`, `src/features/catalog/Dice.tsx` (или хук, откуда он берёт записи) и его тест

**Interfaces:**
- `shelves(from)` получает ещё `fresh: readonly Card[]` — карточки нового в порядке `waiting`, с `news`.

- [ ] **Step 1: Тесты `shelves`**: `fresh` из двух карточек → карусель начинается с них в том же порядке, дальше ряд по типам как раньше, всего не больше пяти; семь `fresh` → первые пять; карточка из `fresh` не повторяется на полках; `fresh` пуст → результат как до правки (существующие тесты не меняются); `later` меньше трёх, но `fresh` есть → карусель из `fresh`.
- [ ] **Step 2: Тест кубика**: невышедшая запись «Напотом» не выпадает.
- [ ] **Step 3:** падают. **Step 4:** `useHome`: `later` без `unreleased`, `fresh` из `useFollowing().list`; `Dice` — без `unreleased`. `Slide`: у карточки с `news` — та же плашка над названием и `news.line` строкой под ним.
- [ ] **Step 5:** зелёные; скриншот главной со слайдом нового (вместе с шагом 3 задачи 12); коммит «Ждётся: новое первым в карусели, невышедшего нет в кубике и на полках».

### Task 11: Окно — «Следить», «что дальше», новое гаснет

**Files:**
- Modify: `src/shared/tmdb/window.ts` и тест (`TitleWindow.dates: Dates` из `datesOf`), `src/app/queryCache.ts` (`VERSION = 23`) и отпечаток в `queryCache.test.ts`, `src/shared/title.ts` и тест, `src/features/title/TitlePage.tsx`, тест окна
- Create: `src/features/title/FollowSwitch.tsx`

**Interfaces:**
- `Title` (из `useTitle`) получает: `news: News` — `newsOf(media, window.dates, сегодня)`, пусто без ответа окна; `followed: boolean`; `fresh: boolean`.

- Строка «что дальше» в шапке — `newsText(news, false, today)`: `next` → «4 сезон — с 14 янв. 2027 · через 20 дней», только `later` → «Объявлен 4 сезон»; ни того ни другого — строки нет. Считается из ответа окна, не из файла: есть у любой записи и сразу.
- `FollowSwitch` — кнопка-переключатель (`aria-pressed`) «Следить» рядом со списками. Показывается, если запись под слежкой или у неё есть `next`/`later`/`unreleased`; у законченного сериала без новостей её нет. Нажатие: `store.change(setFollow(item, !followed, kind, now), …)`, тип — как у «Напотом» с карточки (`useSavedKind`). Сообщения коммита каталога: «Следить: <название>», «Не следить: <название>».
- Окно записи с `fresh` открыто → один раз `store.change(markSeen(id, now.day), 'Увидено: <название>', { quiet: true })`. Без токена и при ошибке молчит (это делает `quiet`).

- [ ] **Step 1: Тесты**: маппер кладёт `dates` (сериал с сезонами и фильм с `release_dates`); отпечаток кэша новый; `useTitle` отдаёт `news` и `followed`; экран (jsdom, фейк): «Следить» у сериала «Напотом» пишет `follow: true`; у сериала «Топчика» кнопка нажата, нажатие пишет `follow: false`; у записи не из каталога нажатие кладёт её в «Напотом» с `follow: true`; открытие окна новой записи пишет `seen` тихо и ровно один раз (StrictMode, повторный рендер).
- [ ] **Step 2:** падают. **Step 3:** написать. **Step 4:** зелёные; скриншот шапки окна сериала и фильма. **Step 5:** коммит «Ждётся: „Следить“ и „что дальше“ в окне».

### Task 12: Фикстуры, e2e, правила проекта

**Files:**
- Create: фикстуры в `src/backend/fixtures/tmdb/` и записи в `src/backend/fixtures/dev/`: невышедший фильм с кино через 3 месяца и цифрой через 5; фильм, вышедший в цифре 3 дня назад; сериал «Топчика» с объявленным сезоном без даты; сериал «Топчика» с сезоном через 20 дней; сериал, закрытый после 2 сезона. Даты — от сегодняшнего дня, как у `tv:100088` в `src/backend/fake.ts`. В малый каталог (`catalog.json`) ничего не добавлять.
- Create: `e2e/following.spec.ts`
- Modify: `CLAUDE.md` (абзац в «Устройство»: `follow.json`, задача, `src/shared/follow`, `useFollowing`, место `wait`, поля `follow` и `seen`), `e2e/remote.spec.ts` при нужде

- [ ] **Step 1:** Фикстуры и записи dev-каталога; `npm run check` — числа тестов малого каталога не изменились.
- [ ] **Step 2: e2e** (desktop и mobile): открыть `/tv/100088` → «Следить» → «Ждётся» в колонке (на телефоне в полосе) → карточка «Одни из нас» в списке; открыть её окно и вернуться → плашки нового на карточке нет; пульт: ↓ из списков колонки доходит до «Ждётся» и до «Топ-250».
- [ ] **Step 3:** Скриншоты dev-сервера для пользователя: список «Ждётся» (компьютер и телефон), главная со слайдом нового, шапка окна. Здесь же закрываются шаги со скриншотами задач 9 и 10.
- [ ] **Step 4:** `npm run check`; `npm run build:e2e && npx playwright test` (порт 4173 свободен — `lsof -ti tcp:4173`); `npm run build && npm run size`.
- [ ] **Step 5:** Коммит «Ждётся: фикстуры, e2e и правила проекта». Сверить `git diff --stat origin/main` со своей работой.

## После плана (делает пользователь)

Скопировать `scripts/follow.yml` в репозиторий с данными как `.github/workflows/follow.yml` и запустить вручную один раз — после того как ветка слита в `main` и запушена: задача берёт скрипт из `main` публичного репозитория.
