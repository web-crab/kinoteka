// Сборка follow.json: кого спросить у TMDB, что взять из вчерашнего файла и что в нём оставить.
// Чистая логика задачи; TMDB и файлы ей дают снаружи. Задача запускает этот файл в Node как есть,
// поэтому пути — с «.ts», а из остального сайта берутся только типы.
import { cutDates, withStart, type Cut } from '../domain/cuts.ts';
import type { Catalog, Item, Media } from '../domain/types.ts';
import type { TmdbDetails } from '../tmdb/types.ts';
import {
  FRESH,
  addDays,
  datesOf,
  newsOf,
  type Dates,
  type Later,
  type News,
} from './news.ts';
import { TMDB, tmdbGet } from '../memory/links.ts';
import {
  asOf,
  awaited,
  closed,
  follows,
  hasNews,
  startOf,
  withAnnounced,
} from './rule.ts';

/** Сколько записей спрашивать одновременно. */
const AT_ONCE = 8;

export interface FollowFile {
  v: 1;
  /** С какого дня AniList не отвечает; отвечает — поля нет. */
  silent?: string;
  titles: Record<string, News>;
}

/** Записи не из памяти IMDb, которые уже вышли: о них больше не спрашивают. */
export interface ReleasedFile {
  v: 1;
  ids: string[];
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export function readFollow(raw: unknown): FollowFile | null {
  if (!isRecord(raw) || raw.v !== 1 || !isRecord(raw.titles)) return null;
  return raw as unknown as FollowFile;
}

/** AniList молчит третий день подряд: пора сказать об этом человеку. */
export const tooLong = (silent: string | undefined, today: string): boolean =>
  silent !== undefined && addDays(silent, 2) <= today;

/** TMDB такой записи не знает (404): номер удалён или слит с другим. Это ответ, а не сбой. */
export class Gone extends Error {}

/** Ответ TMDB о записи со всем нужным; 404 — `Gone`. */
export async function tmdbDetails(
  media: Media,
  id: number,
  key: string,
  send: typeof fetch,
  opts: { wait?: (ms: number) => Promise<void> } = {},
): Promise<TmdbDetails> {
  const url = new URL(`${TMDB}/${media}/${id}`);
  url.searchParams.set(
    'append_to_response',
    media === 'movie' ? 'release_dates,videos' : 'videos',
  );
  url.searchParams.set('language', 'ru-RU');
  // Трейлеры на русском и английском, как на сайте: на русском их часто нет.
  url.searchParams.set('include_video_language', 'ru,en');
  const r = await tmdbGet(url, key, send, opts.wait);
  if (!r.ok) {
    const message = `TMDB ${media}/${id}: ${r.status}`;
    throw r.status === 404 ? new Gone(message) : new Error(message);
  }
  return (await r.json()) as TmdbDetails;
}

/**
 * Вчерашняя новость записи, о которой TMDB сегодня не ответил: вышедшее давнее `FRESH` дней и
 * прошедшая дата уходят, иначе у вечно не отвечающего номера они остались бы навсегда.
 */
function kept(past: News, today: string): News | undefined {
  const news = { ...past };
  const from = addDays(today, -FRESH);
  if (news.now && news.now.day < from) delete news.now;
  if (news.season && news.season.day < from) delete news.season;
  if (news.next && news.next.day < today) delete news.next;
  if (news.later) news.later = asOf(news.later, today);
  return entry(news);
}

/**
 * Вчерашнее начало сезона: о вышедшем AniList молчит. Серии TMDB его больше не подтверждают или оно
 * старше `FRESH` дней — забыто: сборка памяти за это время была, и права она.
 */
const lasting = (
  start: Cut | undefined,
  { last, next }: Dates,
  today: string,
): Cut | undefined =>
  start &&
  Math.max(last?.episode ?? 0, next?.episode ?? 0) > start[0] &&
  start[1] >= addDays(today, -FRESH)
    ? start
    : undefined;

/**
 * Что писать в файл о записи под слежкой: сказать нечего — ничего. Конец сериала — тоже новость:
 * IMDb отстаёт, и до ответа TMDB странице узнать о нём больше негде.
 */
const entry = (news: News): News | undefined =>
  hasNews(news) || news.unreleased || closed(news.status) ? news : undefined;

export async function buildFollow(parts: {
  catalog: Catalog;
  inMemory(item: Item): boolean;
  prev: FollowFile | null;
  released: ReleasedFile | null;
  today: string;
  ask(item: Item): Promise<TmdbDetails>;
  /** Границы сезонов, которые TMDB слил в один, по его номеру (`imdb.json`). */
  cuts?(tmdb: number): readonly Cut[] | undefined;
  /** Объявленное у сериалов по номерам TMDB; null — не ответили, остаётся вчерашнее. */
  announced?(shows: number[]): Promise<ReadonlyMap<number, Later> | null>;
}): Promise<{
  file: FollowFile;
  released: ReleasedFile;
  asked: number;
  failed: number;
  /** Сообщение первого неудачного запроса. */
  error?: string;
}> {
  const { catalog, inMemory, prev, today, ask } = parts;
  const done = new Set(parts.released?.ids);
  // Запись этого или прошлого года бывает в памяти IMDb и до выхода: оценки ставят с фестивалей.
  const recent = (item: Item) =>
    Number(item.year) >= Number(today.slice(0, 4)) - 1;
  const wanted = catalog.items.filter(
    (item) =>
      follows(item, false) ||
      // Дождались: спрашиваем и после того, как запись попала в память.
      awaited(prev?.titles[item.id]) ||
      // Невышедшего в памяти IMDb почти нет: вышло ли остальное, скажет только TMDB. «Не следить» тут
      // не в счёт: сайту всё равно надо знать, что фильм не вышел (кубик и полки его не берут).
      ((!inMemory(item) || recent(item)) && !done.has(item.id)),
  );

  const ahead = await parts.announced?.(
    wanted.flatMap((item) => (item.media === 'tv' ? [item.tmdb] : [])),
  );
  const laterOf = (item: Item) => {
    if (ahead !== null) return ahead?.get(item.tmdb);
    const later = prev?.titles[item.id]?.later;
    return later && asOf(later, today);
  };

  const showNews = (dates: Dates, item: Item, before: Cut | undefined) => {
    const known = parts.cuts?.(item.tmdb);
    const later = laterOf(item);
    const start = startOf(dates, known, later) ?? lasting(before, dates, today);
    const cuts = withStart(known, start);
    const real = cutDates(dates, cuts);
    return {
      ...withAnnounced(newsOf('tv', real, today), later, real.last),
      // Память уже знает эту границу — помнить её здесь незачем.
      ...(cuts !== known && { start }),
    };
  };

  const found: (News | undefined)[] = [];
  const out: string[] = [];
  let next = 0;
  let failed = 0;
  let error: string | undefined;
  const worker = async () => {
    while (next < wanted.length) {
      const i = next++;
      const item = wanted[i]!;
      const past = prev?.titles[item.id];
      let raw: TmdbDetails;
      // Перехватываем только запрос: ошибка в разборе ответа — ошибка кода, задача должна упасть.
      try {
        raw = await ask(item);
      } catch (e) {
        // Записи в TMDB больше нет: ни новостей, ни вопросов о ней завтра.
        if (e instanceof Gone) {
          out.push(item.id);
          continue;
        }
        failed++;
        error ??= e instanceof Error ? e.message : String(e);
        found[i] = past && kept(past, today);
        continue;
      }
      const news =
        item.media === 'tv'
          ? showNews(datesOf('tv', raw), item, past?.start)
          : newsOf('movie', datesOf('movie', raw), today);
      if (follows(item, false) || news.unreleased) {
        found[i] = entry(news);
      } else if (awaited(past) && hasNews(news)) {
        found[i] = { ...news, waited: true };
      } else {
        out.push(item.id);
      }
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));

  // Порядок каталога, а не ответов: файл в репозитории меняется только там, где есть что менять.
  const titles: Record<string, News> = {};
  wanted.forEach((item, i) => {
    const news = found[i];
    if (news) titles[item.id] = news;
  });
  const present = new Set(catalog.items.map((item) => item.id));
  const ids = [...new Set([...done, ...out])].filter((id) => present.has(id));
  return {
    file: {
      v: 1,
      ...(ahead === null && { silent: prev?.silent ?? today }),
      titles,
    },
    released: { v: 1, ids },
    asked: wanted.length,
    failed,
    ...(error !== undefined && { error }),
  };
}
