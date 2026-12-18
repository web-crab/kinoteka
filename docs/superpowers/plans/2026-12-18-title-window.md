# Окно фильма и человека — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** фильм, сериал и человек открываются не модальным листом, а окном-панелью справа от левой колонки (на телефоне — на весь экран) с раскладкой «Афиша с панелью» из дизайна.

**Architecture:**
- Данные: к TMDB добавляются поля, запрос коллекции и разбор окна в новых модулях `src/shared/tmdb/window.ts` и `src/shared/tmdb/person.ts`. Старые `mapTitleDetails`/`mapPerson` не трогаем (в `src/shared/tmdb` работают другие сессии). Награды берутся из Wikidata через новый клиент `src/shared/wikidata` по образцу `src/shared/omdb`.
- Оболочка: `WindowHost` показывает фильм и человека в `Window` (`role="dialog"`, не `<dialog>`). `SheetHost` оставляет в `Sheet` только теги и настройки. Пока окно открыто, `<main>` — `inert`. Нажатие в левой колонке сначала закрывает окно (`await nav.close()`), потом повторяется.
- Экраны: `TitlePage` и `PersonPage` переписываются. Уходят `TitleHeader`, `KindSelect`, `StatusPicker`, `Credits`, `TagPicker`, на их место — `StatusRow`, `TagMenu`, `AwardsPanel`, `PersonRow`, `AwardCard`.

**Tech Stack:** React 19 + React Compiler, wouter, TanStack Query 5, Tailwind 4, lucide-react (`strokeWidth={2.2}`), Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-18-title-window-design.md`. Макет: `.superpowers/brainstorm/6346-1797477425/content/window-8.html`, кадры `f`, `p`, `t`, `m`, `q`, `r`, вид наград — «В» (`awC`).

## Global Constraints

- Тексты дословно:
  - кнопка «←» — `aria-label="Назад"`;
  - корзина — «Убрать из каталога», второе нажатие подтверждает;
  - плашка «№ 21 в топ-250», для диктора «21-е место в топ-250 TMDB»;
  - подсказка «Теги — после выбора списка»;
  - поле меню «Найти или создать», пункты «Создать «…»» и «Изменить теги…»;
  - заголовки блоков «В ролях», «Коллекция «…»», «Похожее», «Награды»;
  - вкладки «Актёр»/«Актриса», «Режиссёр», «Сценарист», «Продюсер», «Композитор», «Оператор», «Монтажёр», «В кинотеке»; без вкладок — «Фильмография»;
  - сортировка «Сначала популярные» / «Сначала новые».
- Размеры:
  - обложка в шапке — `repeat(auto-fill, minmax(min(200px, (100% − 80px) / 5), 1fr))`, от 1440 px — `240px`, зазор 20 px (181 px на 1280, 254 px на 1920); на планшете (481–1023 px) — колонки `GRID`; на телефоне — 3 колонки, зазор 10 px;
  - обложка и фото 2:3, `align-self: start`;
  - фото режиссёров 40 px, от 1440 — 48 px, на телефоне 32 px;
  - строки «В ролях» — `minmax(184px, 1fr)`, фото 38×57;
  - панель наград 280 px; карточка награды 290 px, на телефоне 270 px, постер 56×84;
  - кнопка списка высотой 32 px, ячейка на телефоне — 54 px;
  - кнопка «←» 36×36.
- Только `mauve-*` и `accent`, конфиг Tailwind не трогаем. Анимации — только `transform` и `opacity`. Без `filter: blur` и `backdrop-filter`.
- Тесты, dev-сервер и e2e не ходят в `api.themoviedb.org`, `api.github.com`, `omdbapi.com`, `query.wikidata.org`: только фейковый бэкенд и фикстуры.
- Адреса не меняются: `/movie/:id`, `/tv/:id`, `/person/:id`, `history.state = {depth, item?}`.
- Коммиты по-русски, по путям (`git commit -m … -- <пути>`), в конце `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Ветка `title-window`, рабочая копия `/Users/webcrab/Claude/kinoteka-window`. Не пушить.
- Перед каждым коммитом `npm run check` зелёный. В конце: e2e (`lsof -ti tcp:4173` пусто) и `npm run build && npm run size` (JS ≤ 120 КБ gzip, CSS ≤ 15 КБ).

## Review Focus

1. Метка Wikidata не по шаблону: нет русской, в родительном падеже («за лучшего актёра»), «в категории «…»». Ожидание — читаемое название, а не мусор и не пустота. Тест — задача 3 («categoryName …»).
2. Человек умер, нет даты или места рождения, нет латинского имени. Ожидание — строка без пустых частей и лишних точек. Тест — задача 7 («bornText …», «mapPersonWindow without dates»).
3. Фильма нет в TMDB (404) или нет ключа TMDB. Ожидание — окно с названием из каталога и текстом ошибки, «←» и Esc работают. Тест — задача 5 («404 keeps the window usable»).
4. Открыто меню тегов (лишний шаг истории), а пользователь жмёт список в левой колонке. Ожидание — каталог, а не окно на шаг глубже. Тест — задача 6 («a left-column click with the menu open lands on the catalog»).
5. У награды нет номера TMDB работы, или работы нет в фильмографии. Ожидание — карточка с заглушкой и названием из Wikidata, не кнопка. Тест — задача 7 («an award without a TMDB work is plain text»).

---

### Task 1: TMDB — поля, коллекция, фикстуры

**Files:**
- Modify: `src/shared/tmdb/types.ts`, `src/shared/tmdb/client.ts`, `src/backend/fake.ts`
- Modify fixtures: `src/backend/fixtures/tmdb/movie-603.json`, `tv-1399.json`, `person-6384.json`
- Create fixtures: `src/backend/fixtures/tmdb/person-2975.json`, `collection-2344.json`
- Test: `src/shared/tmdb/client.test.ts`, `src/backend/fake.test.ts`

**Interfaces:**
- Produces:
  - типы `TmdbDetails`: `backdrop_path?`, `belongs_to_collection?: {id; name} | null`, `episode_run_time?: number[]`, `release_dates?: {results: {iso_3166_1; release_dates: {certification}[]}[]}`, `content_ratings?: {results: {iso_3166_1; rating}[]}`;
  - `TmdbListItem.popularity?: number`, `TmdbCredit.department?: string`;
  - `TmdbPerson`: `also_known_as?: string[]`, `deathday?`, `gender?`, `known_for_department?`, `external_ids?: {imdb_id?: string | null}`;
  - `TmdbCollection {id; name; parts: TmdbListItem[]}`;
  - `TmdbClient.collection(id: number): Promise<TmdbCollection>`.

- [ ] **Step 1: Падающие тесты клиента.** В `client.test.ts`:
  - `details asks for release dates of a film and content ratings and external ids of a series` — `append_to_response` у `/movie/603` = `credits,recommendations,similar,release_dates`, у `/tv/1399` = `credits,recommendations,similar,content_ratings,external_ids`;
  - `person asks for combined credits and external ids` — `combined_credits,external_ids`;
  - `collection asks /collection/:id` — путь `/3/collection/2344`, `language=ru-RU`.

  В `fake.test.ts`: `serves the Matrix collection and Laurence Fishburne` — `collection(2344)` отдаёт 4 части; `person(2975)` отдаёт имя «Лоренс Фишбёрн»; `collection(1)` падает с 404.
- [ ] **Step 2:** `npx vitest run src/shared/tmdb/client.test.ts src/backend/fake.test.ts` — FAIL.
- [ ] **Step 3: Типы, клиент, фейковый бэкенд и фикстуры.** Фикстуры урезанные, в форме TMDB, без каталога пользователя:
  - **`movie-603.json`:** `imdb_id: "tt0133093"`; `backdrop_path` (`/tlm8UkiQsitc8rSuIBXpVjOEgfB.jpg` или любой); `belongs_to_collection: {id: 2344, name: "Матрица (Коллекция)"}`; `production_countries` US, AU; `release_dates` — RU с `"18+"` и US с `"R"`; `profile_path` у обоих Вачовски (`/4nE4ttPQBuw1virOz0LYT08c1Vm.jpg`, `/rCScAjSpeKA19BLNR07MqNNeeTT.jpg`); `popularity` у рекомендаций.
  - **`tv-1399.json`:** `origin_country: ["US"]`; `episode_run_time: [60]`; `number_of_episodes: 73`; `status: "Ended"`; `last_air_date: "2019-05-19"`; `content_ratings` только US `"TV-MA"`; `external_ids.imdb_id: "tt0944947"`; `profile_path` у создателей.
  - **`person-6384.json`:** `known_for_department: "Acting"`, `gender: 2`, `also_known_as` с «Keanu Reeves», `external_ids.imdb_id: "nm0000206"`, `popularity` и `vote_average`/`vote_count` у работ, у работы в crew — `department: "Directing"`.
  - **`person-2975.json` (Лоренс Фишбёрн):** `birthday: "1961-07-30"`; `place_of_birth: "Augusta, Georgia, USA"`; `also_known_as` с «Laurence Fishburne»; `external_ids.imdb_id: "nm0000401"`; `gender: 2`; `known_for_department: "Acting"`. В `combined_credits`:
    - cast: Матрица 603, Перезагрузка 604, «На что способна любовь» movie 15765 (постер `/ekCZaoknkwamSpXonOHitGQhHwa.jpg`), «Дети мисс Эверс» movie 133958 (`/fnC7xMbXGDEO7ETVOsTOOPYXTCM.jpg`), «#FreeRayshawn» tv 98624 (`/5S00zTt1wwdEeIXv9kfMltSHhCG.jpg`), «Апокалипсис сегодня» movie 28, все с `popularity`, `vote_average`, `vote_count`;
    - crew: продюсер «#FreeRayshawn» (`department: "Production"`, `job: "Executive Producer"`) и режиссёр 1 работы (`Directing`).
  - **`collection-2344.json`:** 603, 604, 605, 624860 с датами и постерами.
  - **`fake.ts`:** `PEOPLE[2975]`, `COLLECTIONS[2344]`; неизвестное — `notFound()`. В `votes.json` добавить карточки для 604 и 605 не нужно.
- [ ] **Step 4:** те же тесты — PASS; `npm run check` — PASS. Старые тесты, которые сверяют фикстуры (`map.test.ts`, `queries.test.tsx`, `PersonPage.test.tsx`), правятся, только если новые поля их ломают.
- [ ] **Step 5: Commit** «Окно: поля TMDB для окна, запрос коллекции, фикстуры Фишбёрна и коллекции».

### Task 2: Разбор окна фильма и запросы

**Files:**
- Create: `src/shared/tmdb/window.ts`, `src/shared/tmdb/window.test.ts`, `src/shared/domain/people.ts`, `src/shared/domain/people.test.ts`
- Modify: `src/shared/tmdb/queries.ts` (ключ деталей, новые опции), `src/shared/domain/titleMeta.ts` (экспорт `plural`)
- Test: `src/shared/tmdb/queries.test.tsx`

**Interfaces:**
- Consumes: типы задачи 1; `toItem`, `briefOf`, `ratingOf`, `fmtRuntime`, `PersonRef` из `map.ts`; `countryName`, `yearsOf`, `plural` из `titleMeta.ts`.
- Produces:
  ```ts
  // window.ts
  export interface TitleWindow {
    item: Item; backdrop: string;
    facts: string[];          // годы, страны, длительность или «8 сезонов, 73 серии», «серия ≈ 1 ч»
    age: string;              // «18+» или ''
    genres: string;           // «фантастика, боевик», без «мультфильм»
    imdb: string | null;
    crew: PersonRef[]; crewRole: 'Режиссёр' | 'Создатель';
    cast: PersonRef[];        // до 15, sub = персонаж
    similar: Item[];          // до 18: recommendations, потом similar, без повторов
    collection: { id: number; name: string } | null;
    rating: number | null;    // TMDB
  }
  export function mapTitleWindow(raw: TmdbDetails, media: Media): TitleWindow
  export function ageOf(raw: TmdbDetails, media: Media): string
  export function mapCollection(raw: TmdbCollection): Item[]   // по дате выхода
  // queries.ts
  export function useTitleWindow(media: Media, id: number): UseQueryResult<TitleWindow>
  export function collectionOptions(tmdb: TmdbClient | null, id: number | null)
  export function useCollection(id: number | null): UseQueryResult<Item[]>
  // people.ts
  export function nameLines(name: string): [string, string]   // ['Лана', 'Вачовски'], ['Д. Б.', 'Уайсс'], ['Шер', '']
  ```

- [ ] **Step 1: Падающие тесты.**
  - **`window.test.ts`:**
    - `a film: facts, age, genres, crew and collection` — для `movie-603`: `facts` = `['1999', 'США, Австралия', '2 ч 16 мин']`, `age` = `'18+'`, `genres` = `'фантастика, боевик'`, `imdb` = `'tt0133093'`, `crew` — два Вачовски с фото, `crewRole` = `'Режиссёр'`, `cast.length` = 15, `collection` = `{id: 2344, name: 'Матрица (Коллекция)'}`;
    - `a series: years, seasons and episode time, creators` — `tv-1399`: `facts` = `['2011–2019', 'США', '8 сезонов, 73 серии', 'серия ≈ 1 ч']`, `age` = `'18+'` (TV-MA), `crewRole` = `'Создатель'`, `imdb` = `'tt0944947'`;
    - `ageOf takes the Russian mark first and translates an American one` — таблица G 0+, PG 6+, PG-13 12+, R 18+, NC-17 18+, TV-Y 0+, TV-G 0+, TV-Y7 6+, TV-PG 6+, TV-14 16+, TV-MA 18+; RU `'16+'` побеждает US `'R'`; пустая RU-метка — берётся US; нет ни той ни другой — `''`;
    - `no more than three countries`, `similar keeps 18 without repeats`;
    - `episode time under an hour` — `[50]` → `'серия ≈ 50 мин'`, `[70]` → `'серия ≈ 1 ч 10 мин'`;
    - `mapCollection sorts parts by date` — 603, 604, 605, 624860.
  - **`people.test.ts`:** `nameLines` — `'Лана Вачовски'`, `'Д. Б. Уайсс'`, `'Шер'` → `['Шер', '']`, лишние пробелы схлопываются.
  - **`queries.test.tsx`:**
    - `details are cached under a new key` — после `useTitleWindow('movie', 603)` в кэше есть `['tmdb', 'title', 'movie', 603]` и нет `['tmdb', 'details', …]`;
    - `collection is asked only with an id` — `useCollection(null)` не зовёт клиент.
- [ ] **Step 2:** `npx vitest run src/shared/tmdb/window.test.ts src/shared/domain/people.test.ts src/shared/tmdb/queries.test.tsx` — FAIL.
- [ ] **Step 3: Реализация.**
  - `detailsOptions`: ключ `['tmdb', 'title', media, id]` (старые ответы в IndexedDB без возраста и IMDb больше не читаются); `select` прежний.
  - `useTitleWindow` — тот же ключ и `queryFn`, `select: mapTitleWindow`.
  - `collectionOptions`: ключ `['tmdb', 'collection', id]`, неделя, `select: mapCollection`.
  - Годы сериала — `yearsOf(year, briefOf(raw, 'tv').ended)`.
  - «8 сезонов, 73 серии»: через `plural`; без серий — только сезоны.
  - «серия ≈ …» — `fmtRuntime(min)` без хвоста « 0 мин».
- [ ] **Step 4:** тесты — PASS, `npm run check` — PASS.
- [ ] **Step 5: Commit** «Окно: разбор фильма и сериала, возраст, коллекция, новый ключ кэша деталей».

### Task 3: Wikidata — клиент, разбор, бэкенд

**Files:**
- Create: `src/shared/wikidata/client.ts`, `client.test.ts`, `map.ts`, `map.test.ts`, `queries.ts`; `src/backend/fixtures/wikidata/tt0133093.json`, `nm0000401.json`
- Modify: `src/backend/types.ts`, `src/backend/fake.ts`, `src/backend/real.ts`, `src/backend/guard.ts`, `src/backend/guard.test.ts`, `src/app/context.tsx`

**Interfaces:**
- Produces:
  ```ts
  // client.ts
  export interface WikidataAnswer { results: { bindings: Record<string, { value: string; 'xml:lang'?: string }>[] } }
  export interface WikidataClient { awards(imdbId: string): Promise<WikidataAnswer> }
  export class WikidataError extends Error { status: number }
  export function createWikidataClient(opts: { fetch?: typeof fetch }): WikidataClient
  // map.ts
  export interface AwardWork { title: string; media: Media | null; tmdb: number | null }
  export interface AwardEntry { award: 'oscar' | 'emmy'; won: boolean; year: string; category: string; work: AwardWork | null }
  export function awardsOf(answer: WikidataAnswer): AwardEntry[]
  export function categoryName(label: string, en: string): string
  export function filmAwards(entries: readonly AwardEntry[], award: 'oscar' | 'emmy'): { wins: string[]; noms: string[] }
  // queries.ts
  export function awardsOptions(wd: WikidataClient | null, imdbId: string | null | undefined)
  // backend: Backend.wikidata(): WikidataClient; context: useWikidata(): WikidataClient
  ```

- [ ] **Step 1: Падающие тесты.**
  - **`client.test.ts`:**
    - `asks query.wikidata.org with the IMDb id` — GET `https://query.wikidata.org/sparql`, `format=json`, в `query` есть `wdt:P345 "tt0133093"`, `P166`, `P1411`, `P585`, `P1686`, `P4947`, `P4983`;
    - `refuses an id that is not tt/nm digits` — `awards('x"} DROP')` отвергается без запроса;
    - `no network → «Нет связи с Wikidata»`, `500 → «Wikidata: ошибка 500»`.
  - **`map.test.ts`:**
    - `categoryName` по таблице:
      - `'премия «Оскар» за лучший звуковой монтаж'` → `'Лучший звуковой монтаж'`;
      - `'Премия «Оскар» за лучшие визуальные эффекты'` → `'Лучшие визуальные эффекты'`;
      - `'Премия «Эмми» за лучшую мужскую роль в короткометражном комедийном или драматическом сериале'` → `'Лучшая мужская роль в короткометражном комедийном или драматическом сериале'`;
      - `'Премия «Эмми» в категории «Лучший приглашённый актёр в драматическом телесериале»'` → `'Лучший приглашённый актёр в драматическом телесериале'`;
      - `'Прайм-таймовая премия «Эмми» за лучший телефильм'` → `'Лучший телефильм'`;
      - `'премия «Оскар» за лучшую режиссуру'` → `'Лучшая режиссура'`;
      - `'премия «Оскар» за лучшую песню'` → `'Лучшая песня'`;
      - `'премия «Оскар» за лучшего актёра'` → `'За лучшего актёра'`;
      - метка без «премия «…»» (английская) при en `'Academy Award for Best Film Editing'` → `'Best Film Editing'`.
    - `awardsOf keeps Oscars and Emmys, drops a nomination that won` — по фикстуре `tt0133093`: 4 записи, все `won: true`, `year: '2000'`, `award: 'oscar'`, `work: null`.
    - `awardsOf orders wins, then nominations; Oscar before Emmy; newer first` — по `nm0000401`: Эмми 2020 (#FreeRayshawn, tv 98624), Эмми 1997 (movie 133958), Эмми 1993 (TriBeCa, tv 13090), номинация на Оскар 1994 (movie 15765); прочие премии отброшены.
    - `filmAwards sorts categories by name` — `wins` = `['Лучшие визуальные эффекты', 'Лучший звук', 'Лучший звуковой монтаж', 'Лучший монтаж']`, `noms` = `[]`.
  - **`guard.test.ts`:** `query.wikidata.org` отвергается.
- [ ] **Step 2:** `npx vitest run src/shared/wikidata src/backend/guard.test.ts` — FAIL.
- [ ] **Step 3: Реализация.**
  - **Запрос** — q9 из дизайна (`SELECT ?kind ?awardLabel ?en ?time ?forLabel ?tmdbM ?tmdbT`): два `SERVICE wikibase:label`, `ru,en` и `en`. Заголовок `Accept: application/sparql-results+json`. Id проверяется `/^(tt|nm)\d+$/`.
  - **Отбор** — по `en`: `Academy Award for ` → oscar, `Primetime Emmy Award for ` → emmy, прочее пропускается.
  - **Победа съедает номинацию** с тем же `en`, работой и годом.
  - **Порядок:** победы, потом номинации; в каждой группе oscar раньше emmy, новые раньше.
  - **`categoryName`:**
    - снять всё до «премия «X» » включительно, без учёта регистра;
    - «в категории «…»» → содержимое кавычек;
    - «за …»: первое слово на `-ую`/`-юю` — меняем подряд идущие `-ую→-ая`, `-юю→-яя`, у следующего слова `-у→-а`, `-ю→-я`; первое слово на `-ый/-ий/-ой/-ые/-ие` — как есть; иначе «За …»;
    - метка без «премия «» — `en` без «Academy Award for »/«Primetime Emmy Award for »;
    - первая буква заглавная.
  - **`awardsOptions`:** ключ `['wikidata', 'awards', imdbId]`, `queryFn` сразу отдаёт `awardsOf(...)` (в IndexedDB хранится разобранное), `staleTime`/`gcTime` месяц, `retry: false`, без id — `skipToken`.
  - **Бэкенд:**
    - `Backend.wikidata()`;
    - real — `createWikidataClient({fetch})`;
    - fake — фикстура по id, иначе `{results: {bindings: []}}`;
    - guard блокирует `wikidata.org`.
  - **Фикстуры** — ответы q9 в форме SPARQL JSON из `scratchpad/wd`, урезанные до наград: у Матрицы 4 победы и 4 номинации; у Фишбёрна данные из дизайна и пара посторонних премий для отбора.
- [ ] **Step 4:** тесты — PASS, `npm run check` — PASS.
- [ ] **Step 5: Commit** «Окно: награды из Wikidata — клиент, разбор категорий, фикстуры».

### Task 4: Оболочка окна и навигация

**Files:**
- Create: `src/shared/ui/Window.tsx`, `src/app/WindowHost.tsx`, `src/shared/lib/useWide.ts`, `src/app/WindowHost.test.tsx`
- Modify: `src/app/nav.ts`, `src/app/nav.test.tsx`, `src/app/SheetHost.tsx`, `src/app/App.tsx`, `src/features/catalog/CatalogScreen.tsx`, `src/features/catalog/Header.tsx`, `src/index.css`, `src/test/setup.ts`

**Interfaces:**
- Produces:
  ```ts
  // nav.ts
  export interface SheetState { depth: number; item?: Item; menu?: true }
  export const isWindowPath: (path: string) => boolean          // /movie|tv|person/:id
  useSheetNav(): {
    open(path: string, item?: Item, opts?: { replace?: boolean }): void;
    back(): void;
    close(): Promise<void>;       // resolves after the popstate; counts the menu step
    pushMenu(): void; popMenu(): void;  // the tag menu's own history step
    depth: number; item?: Item; menu: boolean;
  }
  // Window.tsx
  export function Window(props: { open: boolean; labelledBy: string; resetKey: string; onEscape(): void; children: ReactNode })
  // WindowHost.tsx
  export function WindowHost(): JSX.Element   // the routes /movie, /tv, /person
  // useWide.ts
  export function useWide(): boolean           // matchMedia('(min-width: 1024px)'); false without matchMedia
  ```

- [ ] **Step 1: Падающие тесты.**
  - **`nav.test.tsx`:**
    - `close resolves after the browser went back` — после двух `open` промис `close()` разрешается, когда `location.pathname === '/kinoteka/'`;
    - `close counts the menu step` — `open('/movie/603')`, `pushMenu()`, `close()` → `/kinoteka/`, `depth` 0;
    - `open with replace keeps the depth` — из шага меню `open('/tags', undefined, {replace: true})` → `history.state.depth` = 2, `history.length` не растёт;
    - `isWindowPath` — да для `/tv/1399`, нет для `/tags`.
  - **`WindowHost.test.tsx`** (через `renderApp`):
    - `a title opens in a window, not a modal dialog` — `getByRole('dialog', {name: 'Матрица'})` не `DIALOG`-элемент, у `<main>` есть `inert`, `document.querySelector('dialog[open]')` = null;
    - `Esc closes the window to the list` — `/movie/603` → `/person/2975` → Esc → `/kinoteka/`;
    - `focus goes to the title and back to the card` — после клика по карточке `document.activeElement` = заголовок `h2`; после Esc фокус на карточке;
    - `tags open as a sheet over the window and close back to it` — `/movie/603` → `open('/tags')` → открыт `dialog[open]` с «Теги», окно с «Матрица» всё ещё в DOM; Esc закрывает только лист;
    - `a left-column click closes the window and does what was clicked` — `matchMedia` даёт ширину ≥ 1024, клик по «Напотом» в левой колонке → окна нет, адрес `/kinoteka/`, выбран список «Напотом».
- [ ] **Step 2:** `npx vitest run src/app` — FAIL.
- [ ] **Step 3: Реализация.**
  - **`nav.close`:** шагов назад — `depth + (menu ? 1 : 0)`; промис ждёт `popstate` (`{once: true}`); при `depth 0` — `navigate('/', {replace: true})` и сразу `resolve`.
  - **`pushMenu`:** `history.pushState({...history.state, menu: true}, '', location.href)`.
  - **`popMenu`:** если `history.state?.menu` — `history.back()`.
  - **`Window`:**
    - `<section role="dialog" aria-labelledby={labelledBy} data-window className="window">` с прокруткой внутри;
    - при смене `resetKey`: `scrollTop = 0` и фокус на `#labelledBy` (`preventScroll`);
    - при открытии запоминает `document.activeElement`, при закрытии возвращает фокус, если элемент `isConnected`;
    - Esc на `document`: только если `sheetStack` пуст и `!e.defaultPrevented`.
  - **`WindowHost`:**
    - показывает текущий оконный адрес;
    - если адрес — лист (`/tags`, `/settings`) при `depth > 1`, показывает последний оконный адрес (хранится в state);
    - на `/` забывает его;
    - `onEscape = nav.close`.
  - **`SheetHost`:** только `/tags` и `/settings`.
  - **`App`:** `<WindowHost />` перед `<SheetHost />`.
  - **`CatalogScreen`:** `inert` у `<main>`, когда открыто окно. У шапки (`Header`) `inert`, когда окно открыто и `!useWide()`.
  - **`Header`:** когда окно открыто — `onClickCapture`:
    - если цель внутри `button, a, input, select`: `preventDefault`, `stopPropagation`, `await nav.close()`;
    - затем `input` — `focus()`, остальное — `click()`.
  - **`index.css`:**
    - `.window`: `fixed inset-0 z-20 bg-mauve-950 overflow-y-auto overscroll-contain`, от 1024 px `left: 248px`;
    - въезд справа через `@starting-style` (`translateX(24px)`, `opacity 0`), при `prefers-reduced-motion` без анимации;
    - `html:has(.window)` — `overflow: hidden`.
  - **`setup.ts`:** заглушка `matchMedia` (по умолчанию `matches: false`), которую тест может подменить.
- [ ] **Step 4:** `npx vitest run src/app` — PASS. Тесты, которые искали лист у фильма и человека (`App.test.tsx`, `SearchHome.test.tsx`, `SearchResults.test.tsx`, `TitleOffline.test.tsx`), переходят на `getByRole('dialog')` окна. «Закрыть» у фильма и человека заменяется Esc или «Назад» — после задачи 5. На этом шаге старые `TitlePage`/`PersonPage` ещё рисуют «Закрыть», поэтому `npm run check` может быть зелёным только вместе с задачей 5. Коммит — после неё.
- [ ] **Step 5:** без коммита, сразу задача 5.

### Task 5: Окно фильма

**Files:**
- Create: `src/shared/ui/WindowTitle.tsx`, `src/shared/ui/PersonRow.tsx`, `src/features/title/StatusRow.tsx`, `src/features/title/TrashButton.tsx`, `src/features/title/AwardsPanel.tsx`, `src/features/title/TitleStrips.tsx`, `src/shared/ui/Medal.tsx`
- Rewrite: `src/features/title/TitlePage.tsx`, `src/features/title/TitlePage.test.tsx`
- Modify: `src/features/catalog/TitleCard.tsx` (`sub`, `current`), `src/features/catalog/PosterInfo.tsx` (медаль из `Medal.tsx`), тесты из шага 4 задачи 4
- Delete: `src/features/title/TitleHeader.tsx`, `KindSelect.tsx`, `StatusPicker.tsx`, `Credits.tsx`; `setKind` и `commitMessage.kind` с их тестами, если больше не используются

**Interfaces:**
- Consumes: `useTitleWindow`, `useCollection` (задача 2); `awardsOptions`, `filmAwards`, `useWikidata` (задача 3); `omdbOptions`, `topOptions`, `awardText`; `Window`/`nav` (задача 4); `TagMenu` (задача 6 — до неё на месте тегов временно рисуются чипы без меню).
- Produces:
  ```ts
  WindowTitle(props: { id: string; title: string; top?: number | null; end?: ReactNode })
  PersonRow(props: { person: PersonRef; variant: 'cast' | 'crew'; role?: string })  // crew: имя в две строки, aria-label `${role} ${name}`
  StatusRow(props: { value: Status | undefined; onPick(s: StatusInfo): void })
  AwardsPanel(props: { media: Media; imdb: string | null })
  TitleCard: sub?: string; current?: boolean
  Medal(props: { className?: string; outline?: boolean })
  ```

- [ ] **Step 1: Падающие тесты** (`TitlePage.test.tsx` заново):
  - `the Matrix window` — в окне:
    - заголовок «Матрица»;
    - «The Matrix»;
    - текст «Фильм · 1999 · США, Австралия · 2 ч 16 мин» и «18+»;
    - «фантастика, боевик»;
    - «8.7» и «IMDb»;
    - плашка со скрытым текстом «118-е место в топ-250 TMDB» (`top.json`: 603 на 118 месте);
    - кнопки «Режиссёр Лана Вачовски» и «Режиссёр Лилли Вачовски», у первой видимый текст «Лана» и «Вачовски» в разных элементах;
    - нет текста «Режиссёр» без имени, нет `combobox` «Что это», нет ссылки «TMDB», нет кнопки «Закрыть».
  - `awards panel lists the Oscars` — `findByText('4 «Оскара»')`, затем `findByText('Лучший звуковой монтаж')`; номинаций нет.
  - `a series: creators, seasons and only the number of Emmys` — `/tv/1399`:
    - «Сериал · 2011–2019 · США · 8 сезонов, 73 серии · серия ≈ 1 ч»;
    - кнопка «Создатель Дэвид Бениофф»;
    - «59 «Эмми»» (если нет в `omdb.json` — добавить в фикстуру), без списка категорий.
  - `cast shows 15 people` — `region` «В ролях» содержит 15 кнопок, первая «Киану Ривз Нео».
  - `collection and similar` — `region` «Коллекция «Матрица (Коллекция)»» — 4 карточки, у текущей `aria-current="true"` и «сейчас»; в «Похожее» нет 604 и 605.
  - `status buttons` — пять кнопок с `aria-pressed`. Нажатие «Топчик» на `/movie/604` (не в каталоге) сохраняет фильм, уведомление «Матрица: Перезагрузка → Топчик» (`role="status"`), окно остаётся. Повторное нажатие на выбранный ничего не пишет в `remote.log`.
  - `an unsaved title shows the tags hint and no trash` — «Теги — после выбора списка», нет кнопки «Убрать из каталога».
  - `trash asks once more, then removes and closes` — первое нажатие «Убрать из каталога» меняет подпись, второе удаляет; с `depth 1` окно закрыто.
  - `404 keeps the window usable` — `/movie/1` с `state.item` из поиска: заголовок из `item`, текст «TMDB: ошибка 404», Esc закрывает.
  - `without a TMDB key` — «Нужен ключ TMDB», списки работают для фильма из каталога.
  - `poster is 2:3 and starts at the top` — у обложки шапки класс `self-start` и `aspect-[2/3]`.
- [ ] **Step 2:** `npx vitest run src/features/title` — FAIL.
- [ ] **Step 3: Реализация** по макету (кадры `f`, `t`, `m`, `r`).
  - **Шапка — сетка из Global Constraints:**
    - обложка `col-start-1 self-start`;
    - справа обёртка `contents lg:col-[2/-1] lg:flex lg:gap-6`. В ней колонка сведений (`contents lg:flex lg:flex-col lg:flex-1 lg:max-w-[520px]`) и `AwardsPanel` (`col-span-full lg:w-[280px] lg:self-start`);
    - на телефоне сведения — `col-[2/-1]`, а режиссёры, списки, теги и панель — `col-span-full`; блок «списки и теги» на компьютере `mt-auto`.
  - **Строка фактов:** `KIND_NAMES[mine?.kind ?? item.kind]` и `facts` через « · »; возраст — рамкой.
  - **Оценка:** OMDb `imdb`, иначе `TitleWindow.rating` с подписью «TMDB»; звезда акцентная от 7.
  - **Плашка топа:** `topOptions`; видимо «№ 21 в топ-250», для диктора «21-е место в топ-250 TMDB». Заголовок `h2` — только название (`tabIndex={-1}`, классы `PlaceTitle` без `mb-5`).
  - **`AwardsPanel`:**
    - заголовок — `awardText(omdb.award)`, если название премии подходит (`oscar` для фильма, `emmy` для сериала); без OMDb — число побед из Wikidata (иначе номинаций);
    - у фильма список `filmAwards(...).wins`, затем «N номинаций» и `noms`;
    - пока Wikidata грузится — до четырёх серых полосок по числу побед;
    - у сериала Wikidata не спрашиваем, панель в одну строку, ширина по содержимому;
    - нет ни числа, ни записей — панели нет.
  - **Кадр:** `backdrop_path` w1280, `left: 60%`, маска влево и вниз, `opacity 0.8`; без кадра — постер w92 с `opacity 0.45`; `aria-hidden`.
  - **`TitleStrips`:** коллекция (`useCollection(collection?.id ?? null)`, текущий — `current`) и «Похожее» без частей коллекции, мини-карточки `TitleCard mini`.
  - **`TrashButton`:** `Trash2`, первое нажатие — подпись «Точно убрать?» и красный цвет, `blur` сбрасывает. После удаления — `nav.back()` при `depth > 1`, иначе `nav.close()`.
  - **`StatusRow`:** `role="group" aria-label="Список"`; на компьютере кнопки в одной рамке высотой 32, на телефоне ячейки 54 с иконкой над подписью.
  - **Скелетоны и ошибки:** нет `base` — скелетон под `WindowTitle` с названием «Фильм»/«Сериал»; ошибка — текст на месте сведений.
- [ ] **Step 4:** `npm run check` — PASS. Сюда входят правки тестов из задачи 4: «Закрыть» → `user.keyboard('{Escape}')`, `dialog[open]` → `getByRole('dialog')`.
- [ ] **Step 5: Commit** (задачи 4 и 5 вместе) «Окно фильма: панель справа от меню, шапка с обложкой, наградами и списками, актёры сеткой, коллекция и похожее».

### Task 6: Меню тегов

**Files:**
- Create: `src/features/title/TagMenu.tsx`, `src/features/title/TagMenu.test.tsx`
- Modify: `src/features/title/TitlePage.tsx`
- Delete: `src/features/title/TagPicker.tsx`

**Interfaces:**
- Consumes: `allTags`, `toggleTag`, `addTag`, `cleanTag`, `commitMessage.tag`; `nav.pushMenu/popMenu/open(..., {replace: true})`.
- Produces: `TagMenu(props: { item: Item })`.

- [ ] **Step 1: Падающие тесты** (`TagMenu.test.tsx`, через `renderApp('/movie/603')`):
  - `chips show only this title's tags` — видна «пересмотреть», нет «с друзьями»;
  - `«+ Тег» opens a menu with all tags checked as on the title` — `checkbox` «пересмотреть» отмечен, «с друзьями» и «однажды» — нет;
  - `a checkbox toggles at once and the menu stays` — отметка «с друзьями» → в каталоге у 603 есть тег, появился чип, меню открыто;
  - `typing filters and Enter creates a new tag` — «нов» → пункт «Создать «нов»», Enter → тег «нов» у фильма, поле пустое;
  - `Enter on an existing name toggles it` — «одна» + Enter → тег «однажды» поставлен;
  - `Esc closes only the menu and focus returns to «+ Тег»` — после Esc окно открыто, `history.state.menu` нет;
  - `«Назад» closes only the menu` — `history.back()` → меню закрыто, окно и адрес на месте;
  - `«Изменить теги…» opens the tags sheet and «Назад» returns to the title` — лист «Теги» открыт, `history.back()` → окно «Матрица» без меню;
  - `a left-column click with the menu open lands on the catalog` (wide) — адрес `/kinoteka/`, окна нет;
  - `a chip opens the same menu`.
- [ ] **Step 2:** `npx vitest run src/features/title/TagMenu.test.tsx` — FAIL.
- [ ] **Step 3: Реализация.**
  - **Открытие и закрытие:** открытие — `nav.pushMenu()`. Закрытие (Esc с `preventDefault`, клик вне меню на `pointerdown`, `focusout` за пределы) — `nav.popMenu()`. `popstate` без `menu` закрывает меню.
  - **Поле** `aria-label="Найти или создать"`; список — `checkbox`. Стрелки вверх и вниз ходят по фокусируемым элементам меню.
  - **Где открывается:** на компьютере — абсолютное меню под кнопкой, ширина 250 px, `z-30`; на телефоне — `fixed inset-x-0 bottom-0`.
  - **«Изменить теги…»** — закрыть меню без `history.back()` и `nav.open('/tags', undefined, {replace: true})`.
- [ ] **Step 4:** `npm run check` — PASS.
- [ ] **Step 5: Commit** «Окно фильма: компактное меню тегов с поиском и созданием».

### Task 7: Окно человека

**Files:**
- Create: `src/shared/tmdb/person.ts`, `src/shared/tmdb/person.test.ts`, `src/features/person/AwardCard.tsx`, `src/features/person/PersonTabs.tsx`
- Rewrite: `src/features/person/PersonPage.tsx`, `src/features/person/PersonPage.test.tsx`
- Modify: `src/shared/tmdb/map.ts` (экспорт `DEPARTMENTS` и предиката `isActing`, `mapPerson` использует его), `src/shared/tmdb/queries.ts` (`usePersonWindow`)

**Interfaces:**
- Consumes: `awardsOptions`/`AwardEntry` (задача 3), `TitleCard sub` (задача 5), `GRID`, `GRID_SIZES`, `WindowTitle`.
- Produces:
  ```ts
  export interface Work { item: Item; role: string; popularity: number }
  export interface PersonTab { key: string; name: string; works: Work[] }
  export interface PersonWindow {
    id: number; name: string; orig: string; photo: string;
    birthday: string; deathday: string; place: string; imdb: string | null;
    tabs: PersonTab[];               // по числу работ; known_for_department — первой
    known: Record<string, Item>;     // 'movie:15765' → работа из combined_credits (постер и название)
  }
  export function mapPersonWindow(raw: TmdbPerson): PersonWindow
  export function sortWorks(works: readonly Work[], order: 'popular' | 'new'): Work[]
  export function bornText(birthday: string, deathday: string, today: Date): string
  export function usePersonWindow(id: number): UseQueryResult<PersonWindow>   // ключ ['tmdb','person',id]
  ```

- [ ] **Step 1: Падающие тесты.**
  - **`person.test.ts`:**
    - `bornText` — `('1961-07-30', '', 2026-12-18)` → `'30 июля 1961, 65 лет'`; день рождения ещё не наступил — возраст на год меньше; `('1931-02-08', '2020-03-05', …)` → `'1931–2020'`; пустая дата → `''`;
    - `mapPersonWindow` (Фишбёрн):
      - `orig` = `'Laurence Fishburne'`;
      - `tabs` = Актёр (6), Продюсер (1), Режиссёр (1), первая — Актёр;
      - роли «Морфеус» и `'исполнительный продюсер'` (перевод `JOBS`);
      - `known['movie:15765'].poster` = `'/ekCZaoknkwamSpXonOHitGQhHwa.jpg'`;
      - `imdb` = `'nm0000401'`;
    - `mapPersonWindow without dates` — нет `birthday`, `place_of_birth`, `also_known_as`: пустые строки;
    - `an actress tab is «Актриса»` (`gender: 1`);
    - `talk shows and «Self» are not roles`;
    - `sortWorks` — popular по `popularity` по убыванию, new по году по убыванию.
  - **`PersonPage.test.tsx`** заново:
    - `Fishburne's window` — заголовок «Лоренс Фишбёрн», «Laurence Fishburne», «30 июля 1961, … · Augusta, Georgia, USA»; нет биографии и «В ваших списках»;
    - `award cards` — `region` «Награды» с 4 карточками по порядку: «Эмми 2020», «Эмми 1997», «Эмми 1993», «номинация на «Оскар» 1994». У первой постер (`img`), у «TriBeCa» заглушка с названием;
    - `an award card opens its work` — нажатие на карточку «Дети мисс Эверс» → `/kinoteka/movie/133958`, `state.item.id` = `'movie:133958'`;
    - `an award without a TMDB work is plain text` — запись фикстуры без `tmdbM`/`tmdbT` не кнопка;
    - `profession tabs` — `tablist` с вкладками «Актёр 6», «Продюсер 1», «Режиссёр 1», «В кинотеке 1», выбрана «Актёр». Переключение на «В кинотеке» показывает одну карточку «Топчик Матрица 1999 · Морфеус»;
    - `filmography cards are list cards that ask nothing` — карточки с подписью «1999 · Морфеус»; клиент TMDB `brief` и OMDb не вызваны (`vi.spyOn`);
    - `sorting` — «Сначала новые» ставит первой самую новую работу;
    - `one profession and nothing in the catalog → «Фильмография N», no tabs` — `renderApp({path: '/person/9340', catalog: {items: [], tags: []}})` (у работ Ланы в фикстуре `department: "Directing"`): заголовок «Фильмография 2», `tablist` нет;
    - `photo 2:3 at the top`, `skeleton and 404 error` — как раньше, без «Закрыть».
- [ ] **Step 2:** `npx vitest run src/shared/tmdb/person.test.ts src/features/person` — FAIL.
- [ ] **Step 3: Реализация** по макету (кадры `p`, `q`, вид карточек «В»).
  - **Вкладки:**
    - Актёр из `cast` через `isActing`; остальные — `crew` по `department` через `DEPARTMENTS`; прочие отделы пропускаются;
    - повторы по `media:id` внутри вкладки убираются;
    - «В кинотеке» — работы всех вкладок, которые есть в каталоге, без повторов, последней вкладкой.
  - **`JOBS`:** Director режиссёр, Producer продюсер, Executive Producer исполнительный продюсер, Writer и Screenplay сценарист, Novel роман, Story сюжет, Original Music Composer композитор, Director of Photography оператор, Editor монтаж, Creator создатель; иначе как есть.
  - **Подпись карточки** — `[item.year, role].filter(Boolean).join(' · ')`.
  - **Вкладки разметкой:** `role="tablist"`/`tab` с `aria-selected`, кнопки в общей рамке. Сортировка — `<select aria-label="Порядок">`.
  - **`AwardCard`:**
    - постер — `Poster` по `known[media:id]`, иначе заглушка с `work.title`;
    - медаль акцентная или контур («номинация на «Оскар»»);
    - категория — до двух строк; работа — в кавычках, одной строкой;
    - кнопка — только при `work.tmdb`, `nav.open(titlePath(...), known[...])`.
  - **Лента** — `overflow-x-auto`, затухание справа, на телефоне до края экрана.
  - **Награды** — `awardsOptions(useWikidata(), person.imdb)`; пусто или ошибка — блока нет.
- [ ] **Step 4:** `npm run check` — PASS.
- [ ] **Step 5: Commit** «Окно человека: награды карточками, вкладки профессий и «В кинотеке», фильмография карточками списка».

### Task 8: e2e на компьютере и телефоне

**Files:**
- Modify: `e2e/navigation.spec.ts`, `e2e/catalog.spec.ts`, `e2e/photos.spec.ts`, `e2e/offline.spec.ts`
- Create: `e2e/window.spec.ts`

- [ ] **Step 1: Тесты.**
  - **`window.spec.ts`:**
    - **оба проекта:** «Топчик» → «Матрица» → окно с заголовком; поставить «Пойдет» (уведомление); «+ Тег» → отметить «с друзьями» → чип; Esc закрывает меню; «В ролях» → «Лоренс Фишбёрн» → видна карточка награды «Дети мисс Эверс»; «Назад» → «Матрица»; Esc → список, адрес `/kinoteka/`;
    - **desktop:** окно начинается в 248 px и занимает всю высоту; обложка 181×271 ±1, `y` обложки меньше `y` блока «В ролях»; клик «Напотом» в левой колонке при открытом окне → окна нет, заголовок списка «Напотом»;
    - **mobile:** окно на всю ширину 390, обложка 113 ±1; «←» шаг назад; нижняя полоса списков не видна под окном.
  - **`navigation.spec.ts`:** «Закрыть» → Esc или «Назад»; «← Назад» → `getByRole('button', {name: 'Назад'})`; проверка ширины постера 110 → 181 (desktop) / 113 (mobile); вкладка «Актёр» вместо региона «Актёр».
  - **`catalog.spec.ts`, `photos.spec.ts`, `offline.spec.ts`:** то же для «Закрыть» и листа.
- [ ] **Step 2:** `lsof -ti tcp:4173` — пусто, затем `npm run build:e2e && npx playwright test` — PASS (при нехватке браузера `npx playwright install chrome` не нужен: используется системный Chrome через `channel: 'chrome'`).
- [ ] **Step 3: Commit** «Окно: e2e на компьютере и телефоне».

### Task 9: Итоговые проверки

- [ ] `npm run check` — PASS.
- [ ] `npm run build && npm run size` — JS ≤ 120 КБ gzip, CSS ≤ 15 КБ. Если не влезает — `PersonPage` грузится лениво (`lazy`), как `TagsPage`.
- [ ] Ветка перебазирована на текущий `react`, если он ушёл вперёд (`git rebase react`), проверки повторены.
- [ ] Один свежий рецензент на всю ветку (superpowers:requesting-code-review), найденное исправлено.
- [ ] Отчёт: ветка `title-window`, коммиты, что не проверено руками.
