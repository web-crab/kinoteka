// Разговоры задачи сборки с TMDB и Wikidata через переданный ей fetch: тесты дают свой, в
// настоящую сеть не ходят. Node выполняет этот файл как есть: пути с «.ts», из сайта только
// типы.
import { cutsOf, type Cut } from '../domain/cuts.ts';
import type { Media } from '../domain/types.ts';
import type { TmdbDetails, TmdbSeason } from '../tmdb/types.ts';
import { endedOf, remembered, type Title } from './build.ts';
import { imdbId, packTitles, type TitleRow } from './codec.ts';
import { linkAll, tmdbFind, tmdbGet, type Links } from './links.ts';
import type { PrizesFile } from './globes.ts';
import type { MemoryFile, TopEntry } from './memory.ts';

const WIKIDATA = 'https://query.wikidata.org/sparql';
/** Wikidata просит скрипты называть себя. */
export const AGENT = 'kinoteka-memory/1 (personal film catalog; monthly)';

interface Found {
  id: number;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path?: string | null;
}

/** Запись по номеру IMDb с русским названием TMDB; null — TMDB её не знает. */
export async function findOnTmdb(
  imdb: string,
  media: Media,
  key: string,
  send: typeof fetch,
): Promise<TopEntry | null> {
  const body = (await tmdbFind(imdb, key, send, { language: 'ru-RU' })) as {
    movie_results?: Found[];
    tv_results?: Found[];
  };
  const found = (media === 'movie' ? body.movie_results : body.tv_results)?.[0];
  if (!found) return null;
  const orig = found.original_title || found.original_name || '';
  return {
    imdb,
    tmdb: found.id,
    title: found.title || found.name || orig,
    orig,
    year: (found.release_date || found.first_air_date || '').slice(0, 4),
    poster: found.poster_path || '',
  };
}

/** Границы сезонов сериала, у которого TMDB завёл всего один; [] — резать нечего. */
async function askCuts(
  tmdb: number,
  counts: readonly number[],
  key: string,
  send: typeof fetch,
): Promise<Cut[]> {
  const url = new URL(`https://api.themoviedb.org/3/tv/${tmdb}`);
  url.searchParams.set('append_to_response', 'season/1');
  const r = await tmdbGet(url, key, send);
  if (r.status === 404) return [];
  if (!r.ok) throw new Error(`TMDB tv ${tmdb}: ${r.status}`);
  const body = (await r.json()) as TmdbDetails & { 'season/1'?: TmdbSeason };
  const own = body.seasons?.filter((s) => s.season_number > 0) ?? [];
  const episodes = body['season/1']?.episodes ?? [];
  const inOrder = episodes.every((e, i) => e.episode_number === i + 1);
  if (own.length !== 1 || !inOrder) return [];
  return cutsOf(
    counts,
    episodes.map((e) => e.air_date || null),
  );
}

/**
 * Границы сезонов мультсериалов по номеру TMDB. На кого он не ответил, у того остаются
 * границы прошлого месяца.
 */
export async function findCuts(
  seasons: ReadonlyMap<number, readonly number[]>,
  links: Links,
  key: string,
  send: typeof fetch,
  last: MemoryFile['cuts'] = {},
): Promise<{ cuts: NonNullable<MemoryFile['cuts']>; failed: number }> {
  const series = [...seasons].flatMap(([imdb, counts]) => {
    const link = links.get(imdb);
    return link?.media === 'tv' ? [{ imdb, tmdb: link.tmdb, counts }] : [];
  });
  const found = new Map<number, Cut[]>();
  const { failed } = await linkAll(series, found, (s) =>
    askCuts(s.tmdb, s.counts, key, send),
  );
  const cuts: NonNullable<MemoryFile['cuts']> = {};
  for (const { imdb, tmdb } of series) {
    const mine = found.get(imdb) ?? last[tmdb];
    if (mine?.length) cuts[tmdb] = mine;
  }
  return { cuts, failed };
}

const AT_ONCE = 8;

/**
 * Места топа по порядку: кандидатов ищут (`find`) по восемь сразу; кого не нашли, уступает
 * место следующему, пока не наберётся `want`.
 */
export async function fillTop(
  candidates: readonly Title[],
  find: (imdb: string) => Promise<TopEntry | null>,
  want = 250,
): Promise<TopEntry[]> {
  const top: TopEntry[] = [];
  for (let i = 0; i < candidates.length && top.length < want; i += AT_ONCE) {
    const batch = candidates
      .slice(i, i + AT_ONCE)
      .map((t) => find(imdbId(t.imdb)));
    for (const e of await Promise.all(batch)) {
      if (e && top.length < want) top.push(e);
    }
  }
  return top;
}

/** Запрос SPARQL к Wikidata, ответ — CSV. POST: в адрес сотни страниц не поместятся. */
export async function askWikidata(
  query: string,
  send: typeof fetch,
): Promise<string> {
  const r = await send(WIKIDATA, {
    method: 'POST',
    body: new URLSearchParams({ query }),
    headers: { Accept: 'text/csv', 'User-Agent': AGENT },
  });
  if (!r.ok) throw new Error(`Wikidata: ${r.status}`);
  return r.text();
}

/**
 * Файл памяти из собранного, по номерам TMDB: чего TMDB не знает, тому на сайте места нет.
 * Две записи IMDb на одном номере TMDB (редко): остаётся первая.
 */
export function buildMemoryFile(parts: {
  date: string;
  titles: Iterable<Title>;
  links: Links;
  /** Номер IMDb сериала → [сезоны, вышедшие серии]. */
  episodes: ReadonlyMap<number, readonly [number, number]>;
  oscars?: PrizesFile;
  globes?: PrizesFile;
  emmys?: PrizesFile;
  cuts?: MemoryFile['cuts'];
  tops: MemoryFile['tops'];
}): MemoryFile {
  const rows: Record<Media, Map<number, TitleRow>> = {
    movie: new Map(),
    tv: new Map(),
  };
  for (const t of remembered(parts.titles)) {
    const link = parts.links.get(t.imdb);
    if (!link || rows[link.media].has(link.tmdb)) continue;
    // Минуты фильма или серии сериала (фильтр «Серия»).
    const row: TitleRow = {
      id: link.tmdb,
      score10: t.score10,
      genres: t.genres,
      runtime: t.runtime,
    };
    if (link.media === 'tv') {
      const [seasons, episodes] = parts.episodes.get(t.imdb) ?? [0, 0];
      Object.assign(row, {
        imdb: t.imdb,
        ended: endedOf(t),
        seasons,
        episodes,
      });
    }
    rows[link.media].set(link.tmdb, row);
  }
  return {
    v: 3,
    date: parts.date,
    titles: {
      movie: packTitles([...rows.movie.values()]),
      tv: packTitles([...rows.tv.values()]),
    },
    ...(parts.oscars && { oscars: parts.oscars }),
    ...(parts.globes && { globes: parts.globes }),
    ...(parts.emmys && { emmys: parts.emmys }),
    ...(parts.cuts && { cuts: parts.cuts }),
    tops: parts.tops,
  };
}
