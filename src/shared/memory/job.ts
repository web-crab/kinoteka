// Разговоры задачи сборки с TMDB и Wikidata через переданный ей fetch: тесты дают свой, в
// настоящую сеть не ходят. Node выполняет этот файл как есть: пути с «.ts», из сайта только
// типы.
import type { Media } from '../domain/types.ts';
import { endedOf, remembered, type Title } from './build.ts';
import { imdbId, packTitles, type TitleRow } from './codec.ts';
import { tmdbFind, type Links, type PeopleLinks } from './links.ts';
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

/** Номера IMDb всех, у кого в памяти есть награды, каждый один раз. */
export function awardedPeople(
  prizes: Pick<MemoryFile, 'oscars' | 'globes' | 'emmys'>,
): number[] {
  const { oscars, globes, emmys } = prizes;
  // У «Оскаров» прежнего файла людей нет, одни номера фильмов.
  const files = [
    'cats' in oscars ? (oscars as PrizesFile) : null,
    emmys,
    globes,
  ];
  return [
    ...new Set(files.flatMap((f) => Object.keys(f?.people ?? {}).map(Number))),
  ];
}

/**
 * Файл памяти из собранного, по номерам TMDB: чего TMDB не знает, тому на сайте места нет.
 * Две записи или два человека IMDb на одном номере TMDB (редко): остаётся первый.
 */
export function buildMemoryFile(parts: {
  date: string;
  titles: Iterable<Title>;
  links: Links;
  /** Номер IMDb сериала → [сезоны, вышедшие серии]. */
  episodes: ReadonlyMap<number, readonly [number, number]>;
  oscars: MemoryFile['oscars'];
  globes?: PrizesFile;
  emmys?: PrizesFile;
  people: PeopleLinks;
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
  const people: Record<string, number> = {};
  for (const nm of awardedPeople(parts)) {
    const id = parts.people.get(nm);
    if (id) people[id] ??= nm;
  }
  return {
    v: 3,
    date: parts.date,
    titles: {
      movie: packTitles([...rows.movie.values()]),
      tv: packTitles([...rows.tv.values()]),
    },
    oscars: parts.oscars,
    ...(parts.globes && { globes: parts.globes }),
    ...(parts.emmys && { emmys: parts.emmys }),
    people,
    tops: parts.tops,
  };
}
