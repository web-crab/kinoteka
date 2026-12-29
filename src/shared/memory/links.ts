// IMDb → TMDB: списки сайта знают запись и человека по номеру TMDB, наборы IMDb и премии —
// по номеру IMDb. Память — по номерам TMDB, поэтому карточка знает оценку и награды сразу.
// TMDB спрашивают один раз о каждом (`/find`), ответы лежат в репозитории с данными
// (imdb-tmdb.json): через месяц спрашивают только о новых. Node выполняет этот файл как есть.
import type { Media } from '../domain/types.ts';
import { sleep } from '../lib/sleep.ts';
import { imdbId, titleKey } from './codec.ts';

const TMDB = 'https://api.themoviedb.org/3';

/** Запись на TMDB. */
export interface Link {
  media: Media;
  tmdb: number;
}

/** Номер IMDb → запись на TMDB; null — TMDB её не знал, когда спрашивали. */
export type Links = Map<number, Link | null>;

/** Номер IMDb человека («nm» отброшено) → его номер на TMDB; null — TMDB его не знал. */
export type PeopleLinks = Map<number, number | null>;

/** imdb-tmdb.json: «m603» — фильм, «t1399» — сериал, '' — на TMDB нет; номера по возрастанию. */
export interface LinksFile {
  v: 1;
  links: Record<string, string>;
  /**
   * Люди с наградами. Кого TMDB не знает, здесь нет: их немного, и о них спрашивают каждый
   * месяц. В файле, записанном до 29.12.2026, поля нет.
   */
  people?: Record<string, number>;
}

const LINK = /^([mt])(\d+)$/;

/** «t1399» → запись; null — что-то другое. */
export function readLink(value: string): Link | null {
  const m = LINK.exec(value);
  return m && { media: m[1] === 'm' ? 'movie' : 'tv', tmdb: Number(m[2]) };
}

/** Связи из файла, как его отдаёт JSON; файла нет или он другого вида — пусто. */
export function readLinks(raw: unknown): Links {
  const links: Links = new Map();
  if (typeof raw !== 'object' || raw === null) return links;
  const { v, links: entries } = raw as Partial<LinksFile>;
  if (v !== 1 || typeof entries !== 'object' || entries === null) return links;
  for (const [imdb, value] of Object.entries(entries)) {
    const link = readLink(String(value));
    if (!link && value !== '') return new Map();
    links.set(Number(imdb), link);
  }
  return links;
}

/** Люди из того же файла. */
export function readPeople(raw: unknown): PeopleLinks {
  const { people } = (raw ?? {}) as Partial<LinksFile>;
  return new Map(
    Object.entries(people ?? {}).map(([nm, id]) => [Number(nm), id]),
  );
}

export function linksFile(links: Links, people: PeopleLinks): LinksFile {
  const out: Record<string, string> = {};
  for (const imdb of [...links.keys()].sort((a, b) => a - b)) {
    const link = links.get(imdb);
    out[imdb] = link ? titleKey(link) : '';
  }
  return {
    v: 1,
    links: out,
    people: Object.fromEntries(
      [...people].flatMap(([nm, id]) => (id === null ? [] : [[nm, id]])),
    ),
  };
}

interface Asked {
  imdb: number;
  type: string;
  year?: string;
}

/**
 * О ком спрашивать TMDB: о ком ещё не спрашивали и кого он не знал новым (этого или прошлого
 * года): новое он добавляет постепенно.
 */
export function toAsk<T extends Asked>(
  titles: Iterable<T>,
  links: Links,
  thisYear: number,
): T[] {
  const out: T[] = [];
  for (const t of titles) {
    const known = links.get(t.imdb);
    if (known === undefined) out.push(t);
    else if (known === null && Number(t.year) >= thisYear - 1) out.push(t);
  }
  return out;
}

/**
 * Запрос к TMDB, общий у задач памяти и «Ждётся». Токен v4 (начинается с eyJ) идёт
 * заголовком, ключ v3 — параметром, как на сайте. 429 — ждать `Retry-After` и повторить,
 * до 10 раз. Ответ с ошибкой возвращается как есть: что с ним делать, решает спросивший.
 */
export async function tmdbGet(
  url: URL,
  key: string,
  send: typeof fetch,
  wait: (ms: number) => Promise<void> = sleep,
): Promise<Response> {
  const bearer = key.startsWith('eyJ');
  if (!bearer) url.searchParams.set('api_key', key);
  const headers: Record<string, string> = bearer
    ? { Authorization: `Bearer ${key}` }
    : {};
  for (let tries = 0; ; tries++) {
    const r = await send(url.href, { headers });
    if (r.status !== 429 || tries >= 10) return r;
    await wait((Number(r.headers.get('Retry-After')) || 1) * 1000);
  }
}

/** `/find` TMDB по номеру IMDb («tt0133093», «nm0000401»), ответ как есть. */
export async function tmdbFind(
  imdb: string,
  key: string,
  send: typeof fetch,
  opts: { language?: string; wait?: (ms: number) => Promise<void> } = {},
): Promise<unknown> {
  const url = new URL(`${TMDB}/find/${imdb}`);
  url.searchParams.set('external_source', 'imdb_id');
  if (opts.language) url.searchParams.set('language', opts.language);
  const r = await tmdbGet(url, key, send, opts.wait);
  if (!r.ok) throw new Error(`TMDB find ${imdb}: ${r.status}`);
  return r.json();
}

/** Фильмы IMDb (и телефильмы) у TMDB — movie, сериалы — tv. */
const SERIES = new Set(['tvSeries', 'tvMiniSeries']);

/** Запись на TMDB по номеру IMDb: сперва среди найденного своего вида. */
export async function findLink(
  imdb: number,
  type: string,
  key: string,
  send: typeof fetch,
): Promise<Link | null> {
  const body = (await tmdbFind(imdbId(imdb), key, send)) as {
    movie_results?: { id: number }[];
    tv_results?: { id: number }[];
  };
  const movie = body.movie_results?.[0];
  const tv = body.tv_results?.[0];
  const series = SERIES.has(type);
  if (series && tv) return { media: 'tv', tmdb: tv.id };
  if (movie) return { media: 'movie', tmdb: movie.id };
  if (tv) return { media: 'tv', tmdb: tv.id };
  return null;
}

/** Номер человека на TMDB по его номеру IMDb. */
export async function findPerson(
  nm: number,
  key: string,
  send: typeof fetch,
): Promise<number | null> {
  const id = `nm${String(nm).padStart(7, '0')}`;
  const body = (await tmdbFind(id, key, send)) as {
    person_results?: { id: number }[];
  };
  return body.person_results?.[0]?.id ?? null;
}

/**
 * Спрашивает обо всех, по `atOnce` сразу, и кладёт ответы в `links`. На чей вопрос TMDB не
 * ответил, того в них нет: о нём спросят через месяц. `report` слышит, сколько сделано.
 */
export async function linkAll<T extends { imdb: number }, L>(
  titles: readonly T[],
  links: Map<number, L>,
  find: (title: T) => Promise<L>,
  atOnce = 20,
  report?: (done: number, total: number) => void,
): Promise<{ asked: number; failed: number }> {
  let next = 0;
  let done = 0;
  let failed = 0;
  const worker = async () => {
    while (next < titles.length) {
      const t = titles[next++]!;
      try {
        links.set(t.imdb, await find(t));
      } catch {
        failed++;
      }
      done++;
      if (report && done % 10_000 === 0) report(done, titles.length);
    }
  };
  await Promise.all(Array.from({ length: atOnce }, worker));
  return { asked: titles.length, failed };
}
