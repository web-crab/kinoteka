// Что объявлено у аниме: TMDB о продолжениях часто не знает, а AniList знает. Ключа у него нет.
// Спрашивает только задача «Ждётся», раз в день и только о том, что под слежкой. Node выполняет
// файл как есть: пути — с «.ts», из сайта только типы.
import { patient } from '../lib/patient.ts';
import type { Later } from './news.ts';
import { byWhen } from './rule.ts';

const ANILIST = 'https://graphql.anilist.co';
/** Открытая таблица: одно аниме под номерами разных баз. */
export const ANIME_LINKS =
  'https://raw.githubusercontent.com/Fribb/anime-lists/master/anime-list-full.json';

/** Номер сериала TMDB → его записи на AniList: там каждый сезон — отдельная. */
export type AnimeLinks = ReadonlyMap<number, readonly number[]>;

interface LinkRow {
  anilist_id?: number;
  themoviedb_id?: { tv?: number };
}

/**
 * Номера из таблицы. Сезоны TMDB в ней же не читать: у слитых в один они часто неверны
 * (проверено 01.01.2027).
 */
export function readAnimeLinks(raw: unknown): AnimeLinks {
  const links = new Map<number, number[]>();
  for (const { anilist_id, themoviedb_id } of raw as LinkRow[]) {
    const tv = themoviedb_id?.tv;
    if (!tv || !anilist_id) continue;
    links.set(tv, [...(links.get(tv) ?? []), anilist_id]);
  }
  // Пустое сошло бы за «ничего не объявлено» и стёрло вчерашнее.
  if (!links.size) throw new Error('Таблица аниме другого вида');
  return links;
}

interface FuzzyDate {
  year: number | null;
  month: number | null;
  day: number | null;
}

interface Media {
  id: number;
  format: string | null;
  status: string | null;
  title: { romaji: string | null; english: string | null };
  startDate: FuzzyDate;
  nextAiringEpisode: { airingAt: number } | null;
  relations: {
    edges: { relationType: string; node: { id: number; type: string } }[];
  };
}

const QUERY = `query ($ids: [Int]) { Page(perPage: 50) { media(id_in: $ids, type: ANIME) {
  id format status title { romaji english } startDate { year month day }
  nextAiringEpisode { airingAt }
  relations { edges { relationType node { id type } } }
} } }`;
/** Записей в одном ответе. */
const PAGE = 50;
/** Продолжение бывает и за вышедшим фильмом: сериал → фильм → сериал. */
const STEPS = 3;

async function ask(
  ids: readonly number[],
  send: typeof fetch,
  wait?: (ms: number) => Promise<void>,
): Promise<Media[]> {
  const r = await patient(
    () =>
      send(ANILIST, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: QUERY, variables: { ids } }),
      }),
    60,
    wait,
  );
  if (!r.ok) throw new Error(`AniList: ${r.status}`);
  const body = (await r.json()) as { data: { Page: { media: Media[] } } };
  return body.data.Page.media;
}

const two = (n: number) => String(n).padStart(2, '0');

/** «2027-04-02», «2027-10», «2027» или '': сколько о дне известно. */
function whenOf({ year, month, day }: FuzzyDate): string {
  if (!year) return '';
  if (!month) return String(year);
  return [year, two(month), ...(day ? [two(day)] : [])].join('-');
}

/** День серии в Японии, как его пишет и TMDB. */
const airingDay = (seconds: number) =>
  new Date((seconds + 9 * 3600) * 1000).toISOString().slice(0, 10);

/** «Season 4», «3rd Season» → номер; половина сезона («Part 2») — не новый сезон. */
function seasonIn({ title }: Media): number | undefined {
  const names = `${title.english ?? ''} ${title.romaji ?? ''}`;
  if (/\b(part|cour)\b/i.test(names)) return undefined;
  const m = /\bseason (\d+)|\b(\d+)(?:st|nd|rd|th) season/i.exec(names);
  return m ? Number(m[1] ?? m[2]) : undefined;
}

/**
 * Что впереди по самой записи; undefined — она вышла, отменена или это не сериал и не фильм. У
 * идущей впереди следующая серия, но только у записи самого сериала (`own`): продолжение, которое
 * уже идёт, — не новость.
 */
function laterOf(media: Media, own: boolean, today: string): Later | undefined {
  const { format, status, nextAiringEpisode } = media;
  if (!['TV', 'ONA', 'MOVIE'].includes(format ?? '')) return undefined;
  const ahead = status === 'NOT_YET_RELEASED';
  if (!ahead && !(own && status === 'RELEASING' && nextAiringEpisode)) {
    return undefined;
  }
  const said = ahead
    ? whenOf(media.startDate)
    : airingDay(nextAiringEpisode!.airingAt);
  // Срок прошёл, а выхода нет: срока больше нет.
  const when = said < today.slice(0, said.length) ? '' : said;
  if (format === 'MOVIE') return { kind: 'movie', when };
  const season = ahead ? seasonIn(media) : undefined;
  return { kind: 'sequel', when, ...(season && { season }) };
}

/**
 * Ближайшее объявленное каждого сериала (`shows` — номера TMDB); нет в ответе — ничего не
 * объявлено. Идёт по записям сериала и дальше по их продолжениям.
 */
export async function askAnime(
  shows: readonly number[],
  links: AnimeLinks,
  today: string,
  send: typeof fetch,
  wait?: (ms: number) => Promise<void>,
): Promise<Map<number, Later>> {
  const known = new Map<number, Media | undefined>();
  const family = new Map(
    shows.flatMap((tv) => {
      const ids = links.get(tv);
      return ids ? [[tv, new Set(ids)] as const] : [];
    }),
  );
  for (let step = 0; step <= STEPS; step++) {
    const fresh = [
      ...new Set([...family.values()].flatMap((ids) => [...ids])),
    ].filter((id) => !known.has(id));
    for (let i = 0; i < fresh.length; i += PAGE) {
      const ids = fresh.slice(i, i + PAGE);
      for (const id of ids) known.set(id, undefined);
      for (const m of await ask(ids, send, wait)) known.set(m.id, m);
    }
    if (!fresh.length || step === STEPS) break;
    for (const ids of family.values()) {
      for (const id of [...ids]) {
        for (const { relationType, node } of known.get(id)?.relations.edges ??
          []) {
          if (relationType === 'SEQUEL' && node.type === 'ANIME') {
            ids.add(node.id);
          }
        }
      }
    }
  }
  return new Map(
    [...family].flatMap(([tv, ids]) => {
      const own = links.get(tv) ?? [];
      const [later] = [...ids]
        .flatMap((id) => {
          const media = known.get(id);
          return (media && laterOf(media, own.includes(id), today)) ?? [];
        })
        .sort((a, b) => byWhen(a.when, b.when));
      return later ? [[tv, later] as const] : [];
    }),
  );
}
