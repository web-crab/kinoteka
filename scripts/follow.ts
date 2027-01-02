// Пишет follow.json, по которому сайт показывает «Ждётся»: что у записей под слежкой вышло, что
// впереди и что объявлено без даты. Раз в день запускается задачей в репозитории с данными
// каталога (scripts/follow.yml); Node 24 выполняет файл как есть, без пакетов.
//
//   TMDB_KEY=… node scripts/follow.ts follow.json [--catalog=data.json] [--memory=imdb.json]
//     [--released=follow-released.json]
//
// data.json и imdb.json только читаются. follow.json — прошлый файл и новый, follow-released.json —
// записи не из памяти IMDb, которые уже вышли: о них TMDB больше не спрашивают.
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import type { Catalog, Item } from '../src/shared/domain/types.ts';
import {
  ANIME_LINKS,
  askAnime,
  readAnimeLinks,
} from '../src/shared/follow/anime.ts';
import {
  buildFollow,
  readFollow,
  tmdbDetails,
  tooLong,
  type ReleasedFile,
} from '../src/shared/follow/job.ts';
import type { Later } from '../src/shared/follow/news.ts';
import { hasNews } from '../src/shared/follow/rule.ts';
import { rowOf, unpackTitles } from '../src/shared/memory/codec.ts';
import type { MemoryFile } from '../src/shared/memory/memory.ts';

const args = process.argv.slice(2);
const option = (name: string, fallback: string) =>
  args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ??
  fallback;
const out = args.find((a) => !a.startsWith('--'));
const catalogPath = option('catalog', 'data.json');
const memoryPath = option('memory', 'imdb.json');
const releasedPath = option('released', 'follow-released.json');
const key = process.env.TMDB_KEY ?? '';
/** Задача пишет только свои файлы: каталог и память IMDb она не трогает. */
const foreign = (path: string) =>
  resolve(path) === resolve(catalogPath) ||
  ['data.json', 'imdb.json'].includes(basename(path).toLowerCase());
if (!out || !key || foreign(out) || foreign(releasedPath)) {
  console.error(
    'Использование: TMDB_KEY=… node scripts/follow.ts follow.json [--catalog=data.json] [--memory=imdb.json] [--released=follow-released.json]',
  );
  process.exit(1);
}

const json = async (path: string): Promise<unknown> =>
  JSON.parse(await readFile(path, 'utf8'));
const optional = async (path: string): Promise<unknown> =>
  existsSync(path) ? json(path) : null;

/** Записи каталога, о которых можно спросить TMDB. */
function readCatalog(raw: unknown): Catalog {
  const { items } = raw as { items?: unknown };
  if (!Array.isArray(items)) throw new Error(`${catalogPath}: нет items`);
  return {
    items: (items as (Partial<Item> | null)[]).filter(
      (item): item is Item =>
        typeof item?.id === 'string' &&
        typeof item.tmdb === 'number' &&
        (item.media === 'movie' || item.media === 'tv'),
    ),
    tags: [],
  };
}

/**
 * Есть ли запись в памяти IMDb. Читает только номера: `readMemory` сайта Node не загрузит.
 * Нет файла — null. Файл другого вида — ошибка: молча задача перестала бы искать невышедшее.
 */
function memoryOf(raw: unknown): ((item: Item) => boolean) | null {
  if (raw === null) return null;
  const file = raw as Partial<MemoryFile>;
  if (file.v !== 3 || !file.titles) {
    console.error(
      `${memoryPath}: память IMDb другой версии (${file.v}), нужна 3 — обнови scripts/follow.ts`,
    );
    process.exit(1);
  }
  const tables = {
    movie: unpackTitles(file.titles.movie),
    tv: unpackTitles(file.titles.tv),
  };
  return (item) => rowOf(tables[item.media], item.tmdb) >= 0;
}

function readReleased(raw: unknown): ReleasedFile | null {
  const file = raw as Partial<ReleasedFile> | null;
  return file?.v === 1 && Array.isArray(file.ids)
    ? (file as ReleasedFile)
    : null;
}

const today = new Date().toISOString().slice(0, 10);

/** Продолжения аниме с AniList. Не ответили — остаётся вчерашнее, а на третий день — `tooLong`. */
async function announced(shows: number[]) {
  if (!shows.length) return new Map<number, Later>();
  try {
    const r = await fetch(ANIME_LINKS);
    if (!r.ok) throw new Error(`Таблица аниме: ${r.status}`);
    const links = readAnimeLinks(await r.json());
    const found = await askAnime(shows, links, today, fetch);
    console.log(
      `AniList: аниме ${shows.filter((tv) => links.has(tv)).length}, объявлено у ${found.size}`,
    );
    return found;
  } catch (e) {
    console.log(`::warning::Продолжения аниме — вчерашние: ${String(e)}`);
    return null;
  }
}

const catalog = readCatalog(await json(catalogPath));
const memory = await optional(memoryPath);
const inMemory = memoryOf(memory);
if (!inMemory) {
  console.log(
    `${memoryPath}: памяти IMDb нет, невышедшее среди остальных записей не ищу`,
  );
}

const { file, released, asked, failed, error } = await buildFollow({
  catalog,
  inMemory: inMemory ?? (() => true),
  prev: readFollow(await optional(out)),
  released: readReleased(await optional(releasedPath)),
  today,
  cuts: (tmdb) => (memory as MemoryFile | null)?.cuts?.[tmdb],
  announced,
  ask: (item) => tmdbDetails(item.media, item.tmdb, key, fetch),
});
// Ключ в сообщении об ошибке не печатаем.
const silent = `не ответило ${failed}${error ? `: ${error.replaceAll(key, '***')}` : ''}`;
// Не ответил ни на один запрос (ключ отозван, TMDB лежит) — вчерашние файлы не трогаем.
if (asked > 0 && failed === asked) {
  console.error(`Спрошено ${asked}, ${silent}`);
  process.exit(1);
}
await writeFile(out, JSON.stringify(file) + '\n');
await writeFile(releasedPath, JSON.stringify(released) + '\n');

const titles = Object.values(file.titles);
// Часть не ответила — предупреждение в GitHub Actions: задача прошла, но это стоит увидеть.
console.log(
  `${failed > 0 ? '::warning::' : ''}${out}: записей в файле ${titles.length}, спрошено ${asked}, ${silent.replaceAll('\n', ' ')}, с новостями ${titles.filter(hasNews).length}`,
);
// Файлы уже записаны, и задача их закоммитит; упавшую задачу GitHub показывает красной и пишет письмо.
if (tooLong(file.silent, today)) {
  console.log(
    `::error::AniList или таблица аниме не отвечают с ${file.silent}`,
  );
  process.exitCode = 1;
}
