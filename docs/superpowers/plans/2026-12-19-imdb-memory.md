# Память IMDb — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** оценки IMDb, четыре топа и «Оскары» берутся из своей памяти. Это `imdb.json` в репозитории с данными, его раз в месяц собирает задача GitHub. Оценок TMDB на сайте больше нет.

**Architecture:**
- Чистая логика памяти — в `src/shared/memory`: кодек оценок, разбор выгрузок IMDb, счёт топов, «Оскары». Эти модули без зависимостей, их импортирует и сайт, и скрипт сборки. Поэтому их импорты написаны с `.ts`, чтобы Node 24 запускал их без сборки.
- Скрипт `scripts/imdb-memory.ts` занимается только вводом-выводом: скачивает выгрузки, ходит в TMDB `find` и Wikidata, пишет файл. Шаблон задачи — `scripts/imdb-memory.yml`.
- Сайт читает файл через GitHub-клиент (`imdb()`), хранит его в IndexedDB отдельно от кэша запросов и отдаёт экранам через `useMemory()`. `useCard` и топы берут данные оттуда.

**Tech Stack:** TypeScript, Node 24 (type stripping, `fetch`, `zlib`, `readline`), React 19, TanStack Query 5, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-19-imdb-memory-design.md`

## Global Constraints

- Тесты и dev не обращаются к `api.github.com`, `api.themoviedb.org` и `datasets.imdbws.com`: только фейковый бэкенд, фикстуры и подменённый `fetch`.
- У скрипта сборки нет зависимостей npm. Модули, которые он импортирует, импортируют друг друга с расширением `.ts`, а типы — через `import type`.
- Тексты:
  - «Топы ещё не собраны»;
  - подпись плитки без счёта — «IMDb»;
  - для диктора: «{N}-е место в топ-250 IMDb», «№ {N} в топе»;
  - пункт левой колонки — «Топ-250».
- Окно показывает оценку с подписью «IMDb». Подписи «TMDB» у оценки больше нет.
- Бюджет: JS не больше 150 КБ gzip, CSS не больше 15 КБ. CSS почти на пределе, новые классы — только при необходимости.
- Маппер карточки меняется, поэтому `VERSION` в `src/app/queryCache.ts` поднимается до 6, а в тест вписывается новый отпечаток.

## Review Focus

- Файла памяти нет (404) или он битый: сайт работает как без памяти (оценки из OMDb, топ «ещё не собраны») и не падает.
- Память читается с диска позже первой карточки: карточка не спрашивает OMDb, пока память не прочитана.
- Номер IMDb с ведущими нулями (`tt0068646`) и восьмизначный (`tt11126994`) находятся одинаково.
- Оценка 10.0 и 1.0 (края алфавита) переживают кодек без потерь.
- В топе TMDB не нашёл тайтл: место берёт следующий кандидат, в списке ровно 250 (или сколько нашлось).

---

### Task 1: Кодек и модель памяти

**Files:**
- Create: `src/shared/memory/codec.ts`, `src/shared/memory/memory.ts`
- Test: `src/shared/memory/codec.test.ts`, `src/shared/memory/memory.test.ts`

**Interfaces:**
- Produces:
  - `packRatings(rows: readonly [imdb: number, score10: number][]): { ids: string; scores: string }` — rows в любом порядке, внутри сортирует;
  - `unpackRatings(p: { ids: string; scores: string }): Map<number, number>` — номер → оценка ×10;
  - `imdbNumber(id: string): number | null` — `'tt0068646'` → `68646`;
  - `interface MemoryFile { v: 1; date: string; ratings: {ids,scores}; oscars: Record<string, [number, number]>; tops: Record<Kind, TopEntry[]> }`;
  - `interface TopEntry { imdb: string; tmdb: number; title: string; orig: string; year: string; poster: string }`;
  - `readMemory(raw: unknown): Memory | null` — проверяет форму, иначе null;
  - `interface Memory { date: string; rating(imdb: string | undefined): number | null; oscar(imdb: string | undefined): Award | null; tops: Record<Kind, Item[]> }`.
  - `Item` топа: `id: '${media}:${tmdb}'`, `media` и `kind` по списку (`film`/`cartoon` → `movie`, `series`/`animseries` → `tv`), `overview: ''`.
  - `oscar`: при победах `{ name: 'oscar', won: true, count: побед }`, иначе при номинациях `{ won: false, count: номинаций }`, иначе null.

- [ ] Тесты кодека:
  - круг `pack → unpack` на `[[133093, 87], [68646, 92], [11126994, 90], [1, 10], [2, 100]]` даёт ту же карту;
  - `scores.length` равна числу записей;
  - в `ids` и `scores` нет `"` и `\`;
  - `imdbNumber('tt0068646') === 68646`, а `imdbNumber('nm1')`, `''` и `'tt'` дают null.
- [ ] Тесты `readMemory`:
  - `rating('tt0133093') === 8.7`, `rating(undefined) === null`;
  - `oscar` для `[4,4]`, `[0,1]` и отсутствующего;
  - `tops.film[0]` — `Item` с `id 'movie:278'`, `kind 'film'`;
  - `readMemory({})`, `readMemory(null)` и `readMemory({ v: 2 })` дают null.
- [ ] Прогнать: падают.
- [ ] Реализация. Алфавит оценок — печатные ASCII 32–126 без `"` (34) и `\` (92); индекс = оценка×10 − 10.
- [ ] `npx vitest run src/shared/memory` — зелёный. Коммит «Память IMDb: кодек оценок и модель памяти».

### Task 2: Сборка памяти из выгрузок (чистая логика)

**Files:**
- Create: `src/shared/memory/build.ts`
- Test: `src/shared/memory/build.test.ts`

**Interfaces:**
- Consumes: `packRatings`, `MemoryFile`, `TopEntry` (Task 1).
- Produces:
  - `interface Title { imdb: number; type: string; genres: string[]; adult: boolean; score10: number; votes: number }`;
  - `readBasics(line: string): Omit<Title,'score10'|'votes'> | null` и `readRatings(line: string): [imdb, score10, votes] | null` — строки TSV, `\N` — пусто, заголовок — null;
  - `kindOfTitle(t): Kind | null` — по таблице из дизайна;
  - `TOP_RULES: Record<Kind, { votes: number; weight: number }>` — фильмы `{25000, 25000}`, остальные — стартовые значения, подбираются по данным (Task 3);
  - `topCandidates(titles: Iterable<Title>, kind: Kind, count: number): Title[]` — по WR, при равенстве больше голосов;
  - `MIN_VOTES`, `ratingRows(titles): [number, number][]` — типы `movie`, `tvMovie`, `tvSeries`, `tvMiniSeries`, голосов не меньше `MIN_VOTES`;
  - `oscarsFrom(won: WikidataCsvRows, nom: WikidataCsvRows): Record<string, [number, number]>` — строки `imdb,count` из CSV Wikidata.

- [ ] Тесты:
  - `readBasics` и `readRatings` на настоящих строках формата IMDb, включая `\N` и заголовок;
  - `kindOfTitle`: Animation-фильм → `cartoon`, `Documentary` → null для фильма, мини-сериал → `series`, Reality-TV → null;
  - `topCandidates`: 8,9 от 600 голосов ниже 8,7 от 7500 при `weight 1500`; ниже порога голосов не берётся; взрослое не берётся;
  - `ratingRows` отбрасывает эпизоды и всё ниже `MIN_VOTES`;
  - `oscarsFrom` складывает победы и номинации по номеру.
- [ ] Прогнать: падают. Реализовать. Зелёный. Коммит «Память IMDb: топы, оценки и «Оскары» из выгрузок».

### Task 3: Скрипт сборки и задача GitHub

**Files:**
- Create: `src/shared/memory/job.ts` (сеть через переданный `fetch`), `scripts/imdb-memory.ts`, `scripts/imdb-memory.yml`
- Modify: `tsconfig.json` (`include` + `scripts`), `eslint.config.js` (Node-глобалы для `scripts`)
- Test: `src/shared/memory/job.test.ts`

**Interfaces:**
- Consumes: Task 1 и Task 2.
- Produces:
  - `findOnTmdb(imdb: string, media: Media, key: string, send: typeof fetch): Promise<TopEntry | null>` — `GET https://api.themoviedb.org/3/find/{imdb}?external_source=imdb_id&language=ru-RU&api_key=…`, берёт `movie_results[0]` или `tv_results[0]`;
  - `fillTop(candidates: Title[], media, key, send, want = 250): Promise<TopEntry[]>` — по порядку, ненайденные пропускает, параллельно не больше 8 запросов;
  - `oscarQueries(): [string, string]` — SPARQL побед и номинаций (категории `?cat wdt:P1027 wd:Q212329`, `VALUES` из первого запроса);
  - `buildMemoryFile(parts): MemoryFile`.
  - `scripts/imdb-memory.ts <out.json>`: читает `TMDB_KEY` из окружения; без ключа (`--no-tmdb`) пишет топы с английскими названиями из выгрузки, с `tmdb: 0`, чтобы посмотреть топы на настоящих данных без TMDB; печатает размер файла и число оценок.

- [ ] Тесты `job.ts` с подменённым `fetch`:
  - `findOnTmdb` берёт русское название, постер и год;
  - пустой ответ даёт null;
  - `fillTop` пропускает ненайденный и добирает следующий до `want`;
  - `buildMemoryFile` проходит через `readMemory` без потерь.
- [ ] Прогнать: падают. Реализовать. Зелёный.
- [ ] `scripts/imdb-memory.yml`:
  - `schedule: cron '0 4 1 * *'` и `workflow_dispatch`, `permissions: contents: write`;
  - checkout репозитория с данными;
  - checkout `web-crab/kinoteka` в `site/`;
  - `actions/setup-node` 24;
  - `node site/scripts/imdb-memory.ts imdb.json` с `TMDB_KEY: ${{ secrets.TMDB_KEY }}`;
  - коммит и пуш `imdb.json`, если он изменился.
- [ ] `npm run check` — зелёный. Коммит «Память IMDb: скрипт сборки и задача GitHub».

### Task 4: Память на сайте

**Files:**
- Modify: `src/shared/github/client.ts` (+ `imdb()`), `src/backend/fake.ts` (+ `imdb()` фейкового GitHub, память собирается в коде), `src/shared/sources.ts` (`useGithub`)
- Create: `src/shared/memory/store.ts` (диск), `src/shared/memory/queries.ts` (`useMemory`)
- Test: `src/shared/github/client.test.ts`, `src/backend/fake.test.ts`, `src/shared/memory/queries.test.tsx`

**Interfaces:**
- Produces:
  - `GithubClient.imdb(known?: string): Promise<{ sha: string; text: string | null } | null>` — null, если файла нет (404); `text` null, если sha равен `known` (тогда сам файл не скачивается); иначе файл (raw);
  - `useMemory(): { memory: Memory | null; settled: boolean }` — `settled`, когда память прочитана с диска и проверена (или её взять неоткуда: нет токена GitHub);
  - запрос `['memory']`: сначала диск (`${prefix}imdb` → `{ sha, checked, text }`), проверка у GitHub — если `checked` старше суток; staleTime сутки.
  - В фейке файл `imdb.json`:
    - оценки — `imdbRating` из `fixtures/omdb.json`, кроме «Аниматрицы» (`tt0328832`): она проверяет запасной путь через OMDb;
    - «Оскары» — из строк `Awards` фикстур;
    - топы — места из `fixtures/tmdb/top.json`, остальное — заполнители, как сейчас (`9_000_000 + place` и т. д.).
- [ ] Тесты:
  - клиент: 404 даёт null; тот же sha даёт `text null` и не делает второго запроса; другой sha — raw-текст;
  - `useMemory`: без GitHub — `{ memory: null, settled: true }`; с фейком — `memory.rating('tt0133093') === 8.7`; второй вызов за сутки не идёт в GitHub.
- [ ] Прогнать: падают. Реализовать. Зелёный. Коммит «Память IMDb: файл из репозитория данных, своё место на диске».

### Task 5: Карточка и окно без оценок TMDB

**Files:**
- Modify:
  - `src/shared/card.ts`;
  - `src/shared/tmdb/map.ts` (удалить `ratingOf`, `TitleBrief.rating`, `rating` из `toItem`);
  - `src/shared/tmdb/window.ts` (удалить `rating`);
  - `src/shared/domain/types.ts` (удалить `Item.rating`);
  - `src/shared/domain/catalog.ts`;
  - `src/features/title/similar.ts` (порядок TMDB);
  - `src/features/title/TitlePage.tsx` (`Score` всегда «IMDb»);
  - `src/features/catalog/TitleCard.tsx` (комментарий);
  - `src/features/settings/SettingsPage.tsx` (подсказка OMDb);
  - `src/app/queryCache.ts` (`VERSION 6`).
- Test: `src/shared/card.test.tsx`, `src/shared/tmdb/map.test.ts`, `src/shared/tmdb/window.test.ts`, `src/features/title/similar.test.ts`, `src/app/queryCache.test.ts`, тесты экранов с оценками.

**Interfaces:**
- Consumes: `useMemory` (Task 4).
- Produces: `CardInfo` без `imdb`, остальное то же. `rating` — память, затем OMDb, затем null.

- [ ] Тесты `useCard`:
  - «Матрица» — 8.7 и «Оскар» 4 из памяти, OMDb не спрошен;
  - «Аниматрица» (нет в памяти) — оценка из OMDb;
  - без памяти и без OMDb — `rating null`, а не TMDB;
  - сериал «Аркейн» — оценка из памяти, «Эмми» из OMDb;
  - карточка не спрашивает OMDb, пока `settled` false.
- [ ] Прогнать: падают. Реализовать. Убрать оценки TMDB из типов и мапперов, поправить тесты. Поднять `VERSION`, вписать отпечаток.
- [ ] `npm run check` — зелёный. Коммит «Оценки только IMDb: из памяти, иначе OMDb».

### Task 6: Топы из памяти и пункт «Топ-250»

**Files:**
- Modify:
  - `src/shared/tmdb/queries.ts` — удалить `topOptions`, `TOP_QUERY`, `useTopItems`;
  - `src/shared/tmdb/client.ts` и его тест — удалить `discover`;
  - `src/shared/tmdb/map.ts` — удалить `topItems`;
  - `src/backend/fake.ts` — удалить `discover`/`topPage`;
  - `src/shared/card.ts` — место в топе из памяти;
  - `src/features/catalog/TopList.tsx`, `TopTiles.tsx`, `StatusTabs.tsx`;
  - `src/shared/ui/WindowTitle.tsx` и `PosterInfo.tsx` — тексты IMDb;
  - `src/app/queryCache.ts` — без `['tmdb','top']`.
- Create: `useTopItems(kind): { items: readonly Item[]; pending: boolean; missing: boolean }` в `src/shared/memory/queries.ts`.
- Test: `TopList.test.tsx`, `CatalogScreen.test.tsx` (пункт), `e2e/top.spec.ts`.

- [ ] Тесты:
  - топ из памяти: 250 карточек, места фикстур прежние;
  - без памяти — «Топы ещё не собраны»;
  - плитки считают «N в кинотеке» сразу;
  - пункт «Топ-250» в левой колонке открывает топ, который открывали последним (в первый раз `{ top: 'film' }`), и становится текущим в топе;
  - списки в топе не текущие.
- [ ] Прогнать: падают. Реализовать. Последний тип топа хранить в `kv` (`top`).
- [ ] `npm run check`, `npm run build && npm run size`, e2e. Коммит «Топы из памяти IMDb, пункт «Топ-250» в левой колонке».

### Task 7: Проверка на настоящих данных и передача

- [ ] С разрешения пользователя скачать выгрузки IMDb и прогнать `node scripts/imdb-memory.ts --no-tmdb`. Посмотреть первые 30 мест каждого топа, размер файла и число оценок. Подобрать `TOP_RULES` и `MIN_VOTES`. Коммит.
- [ ] `CLAUDE.md`: строка о памяти (`src/shared/memory`, `imdb.json`, задача в репозитории с данными).
- [ ] Скриншоты на компьютере и телефоне, записка в общей папке. Отчёт пользователю: что положить в репозиторий с данными (файл задачи, секрет `TMDB_KEY`).
