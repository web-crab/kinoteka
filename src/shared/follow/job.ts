// Сборка follow.json: кого спросить у TMDB, что взять из вчерашнего файла и что в нём оставить.
// Чистая логика задачи; TMDB и файлы ей дают снаружи. Задача запускает этот файл в Node как есть,
// поэтому пути — с «.ts», а из остального сайта берутся только типы.
import type { Catalog, Item, Media } from '../domain/types.ts';
import type { TmdbDetails } from '../tmdb/types.ts';
import { FRESH, addDays, datesOf, newsOf, type News } from './news.ts';
import { tmdbGet } from '../memory/links.ts';
import { awaited, closed, follows, hasNews } from './rule.ts';

const TMDB = 'https://api.themoviedb.org/3';
/** Сколько записей спрашивать одновременно. */
const AT_ONCE = 8;

export interface FollowFile {
  v: 1;
  date: string;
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

/** TMDB такой записи не знает (404): номер удалён или слит с другим. Это ответ, а не сбой. */
export class Gone extends Error {}

/**
 * Ответ TMDB о записи со всем нужным; 429 — ждать `Retry-After` и повторить до 10 раз, 404 —
 * `Gone`.
 */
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

/** Вчерашняя новость в сегодняшней: перенос даты и «Закрыт». */
export function withPast(
  media: Media,
  news: News,
  prev: News | undefined,
  today: string,
): News {
  if (!prev) return news;
  const out: News = { ...news };
  const { next } = news;
  const was = prev.next;
  // Перенос — у того же события: следующая серия после вышедшей ничего не переносит.
  if (
    next &&
    was &&
    next.kind === was.kind &&
    next.season === was.season &&
    next.episode === was.episode &&
    (next.day !== was.day || was.moved)
  ) {
    out.next = { ...next, moved: true };
  }
  // «Закрыт» говорят только о сериале: отменённый фильм не закрывали.
  if (media === 'tv' && closed(news.status)) {
    // О закрытии TMDB дня не говорит: им считается день, когда задача это заметила.
    const ended = !closed(prev.status)
      ? { kind: 'ended' as const, day: today }
      : prev.now?.kind === 'ended' && prev.now.day >= addDays(today, -FRESH)
        ? prev.now
        : undefined;
    if (ended && (!news.now || news.now.day <= ended.day)) out.now = ended;
  }
  return out;
}

/**
 * Вчерашняя новость записи, о которой TMDB сегодня не ответил: вышедшее давнее `FRESH` дней и
 * прошедшая дата уходят, иначе у вечно не отвечающего номера они остались бы навсегда.
 */
function kept(item: Item, past: News, today: string): News | undefined {
  const news = { ...past };
  const from = addDays(today, -FRESH);
  if (news.now && news.now.day < from) delete news.now;
  if (news.season && news.season.day < from) delete news.season;
  if (news.next && news.next.day < today) delete news.next;
  return entry(item, news);
}

/**
 * Что писать в файл о записи под слежкой. Без новостей — только статус идущего сериала: без него
 * завтра не заметить, что сериал закрыли.
 */
function entry(item: Item, news: News): News | undefined {
  if (hasNews(news) || news.unreleased) return news;
  if (item.media === 'tv' && news.status && !closed(news.status)) {
    return { status: news.status };
  }
  return undefined;
}

export async function buildFollow(parts: {
  catalog: Catalog;
  inMemory(item: Item): boolean;
  prev: FollowFile | null;
  released: ReleasedFile | null;
  today: string;
  ask(item: Item): Promise<TmdbDetails>;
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
        found[i] = past && kept(item, past, today);
        continue;
      }
      const news = withPast(
        item.media,
        newsOf(item.media, datesOf(item.media, raw), today),
        past,
        today,
      );
      if (follows(item, false) || news.unreleased) {
        found[i] = entry(item, news);
      } else if (awaited(prev?.titles[item.id]) && hasNews(news)) {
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
    file: { v: 1, date: today, titles },
    released: { v: 1, ids },
    asked: wanted.length,
    failed,
    ...(error !== undefined && { error }),
  };
}
