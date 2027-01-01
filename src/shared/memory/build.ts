// Как память собирается из наборов IMDb (datasets.imdbws.com): что она хранит о каждом
// названии и четыре топа. Чистая логика: скрипт сборки пропускает через неё файлы. Он
// запускает этот файл в Node как есть, поэтому импорты — с «.ts», а с сайта — только типы.
import type { Kind, Media } from '../domain/types.ts';

/** Топы, в порядке типов каталога. */
export const KINDS: readonly Kind[] = [
  'film',
  'series',
  'cartoon',
  'animseries',
];

/** Фильмы и мультфильмы у TMDB — movie, сериалы — tv. */
export const mediaOf = (kind: Kind): Media =>
  kind === 'film' || kind === 'cartoon' ? 'movie' : 'tv';

/** Название из title.basics со своей строкой title.ratings. */
export interface Title {
  /** Номер IMDb без «tt». */
  imdb: number;
  /** Тип IMDb: movie, tvSeries, tvMiniSeries, tvEpisode… */
  type: string;
  /** Английское название: его показывают топы, собранные без TMDB. */
  title: string;
  year: string;
  /** У сериала — год конца; '' — идёт или неизвестно. */
  end: string;
  /** Минуты (у сериала — серии); 0 — неизвестно. */
  runtime: number;
  adult: boolean;
  genres: string[];
  /** Оценка ×10. */
  score10: number;
  votes: number;
}

export type Basics = Omit<Title, 'score10' | 'votes'>;

const NONE = '\\N';
const value = (s: string | undefined) =>
  s === undefined || s === NONE ? '' : s;
const idOf = (s: string | undefined) => {
  const m = /^tt(\d+)$/.exec(s ?? '');
  return m ? Number(m[1]) : null;
};

/** Строка title.basics; null — заголовок или битая строка. */
export function readBasics(line: string): Basics | null {
  const [id, type, title, , adult, year, end, runtime, genres] =
    line.split('\t');
  const imdb = idOf(id);
  if (imdb === null || !type) return null;
  return {
    imdb,
    type,
    title: value(title),
    year: value(year),
    end: value(end),
    runtime: Number(value(runtime)) || 0,
    adult: adult === '1',
    genres: value(genres) ? value(genres).split(',') : [],
  };
}

/** Строка title.episode: [серия, сериал, сезон (0 — нет)]; null — заголовок. */
export function readEpisode(line: string): [number, number, number] | null {
  const [id, parent, season] = line.split('\t');
  const episode = idOf(id);
  const series = idOf(parent);
  if (episode === null || series === null) return null;
  return [episode, series, Number(value(season)) || 0];
}

/**
 * Сезоны и серии нужных сериалов (`series`). В счёт идут только вышедшие серии — те, у
 * которых есть оценка IMDb; у объявленной её ещё нет. Сериал → [сезоны, серии].
 */
export function tallyEpisodes(
  series: ReadonlySet<number>,
  aired: (episode: number) => boolean,
) {
  const tally = new Map<number, { seasons: Set<number>; episodes: number }>();
  return {
    add([episode, parent, season]: readonly [number, number, number]) {
      if (!series.has(parent) || !aired(episode)) return;
      let t = tally.get(parent);
      if (!t) tally.set(parent, (t = { seasons: new Set(), episodes: 0 }));
      if (season) t.seasons.add(season);
      t.episodes++;
    },
    counts(): Map<number, [number, number]> {
      return new Map(
        [...tally].map(([id, t]) => [id, [t.seasons.size, t.episodes]]),
      );
    },
  };
}

/**
 * Серии по сезонам, с первого подряд, у сериалов, где сезонов больше одного: по ним режут
 * «один сезон» TMDB (`cutsOf`). В счёт идут все серии, и без оценки: иначе граница съехала бы.
 */
export function tallySeasons(series: ReadonlySet<number>) {
  const tally = new Map<number, number[]>();
  return {
    add([, parent, season]: readonly [number, number, number]) {
      if (!season || !series.has(parent)) return;
      let counts = tally.get(parent);
      if (!counts) tally.set(parent, (counts = []));
      counts[season - 1] = (counts[season - 1] ?? 0) + 1;
    },
    counts(): Map<number, number[]> {
      return new Map(
        [...tally].flatMap(([id, counts]) => {
          const gap = Array.from(counts).indexOf(undefined as never);
          const row = gap < 0 ? counts : counts.slice(0, gap);
          return row.length > 1 ? [[id, row]] : [];
        }),
      );
    },
  };
}

/**
 * Год конца сериала, как его показывает карточка («2008–2013»); null — ещё идёт.
 * Мини-сериал, у которого IMDb не указал конец, кончился в год начала.
 */
export function endedOf(
  t: Pick<Title, 'type' | 'year' | 'end'>,
): number | null {
  if (t.end) return Number(t.end);
  return t.type === 'tvMiniSeries' ? Number(t.year) || null : null;
}

/** Строка title.ratings: [номер, оценка ×10, голоса]; null — заголовок. */
export function readRatings(line: string): [number, number, number] | null {
  const [id, score, votes] = line.split('\t');
  const imdb = idOf(id);
  if (imdb === null) return null;
  return [imdb, Math.round(Number(score) * 10), Number(votes)];
}

const SERIES_TYPES = new Set(['tvSeries', 'tvMiniSeries']);

/**
 * В какой топ может попасть название; null — ни в какой (серия, короткометражка, телефильм).
 * Документальные, ток-шоу и подобное остаются, как в топах самого IMDb.
 */
export function kindOfTitle(t: Pick<Title, 'type' | 'genres'>): Kind | null {
  const animated = t.genres.includes('Animation');
  if (t.type === 'movie') return animated ? 'cartoon' : 'film';
  if (SERIES_TYPES.has(t.type)) return animated ? 'animseries' : 'series';
  return null;
}

/**
 * Сколько голосов нужно, чтобы стоять в топе. Место решает сама оценка, поэтому порог —
 * единственная защита от 9,2, которые поставили двенадцать тысяч фанатов. Подобраны в
 * декабре 2026 сравнением с Top 250 самого IMDb. У сериалов порог низкий нарочно: при
 * 100 000 из 192 сериалов IMDb остаётся 89, при 30 000 — 154, и места ближе всего (решение
 * пользователя 29.12.2026). У фильмов, наоборот, ниже 150 000 топ заполняет индийское кино.
 */
export const TOP_VOTES: Record<Kind, number> = {
  film: 150_000,
  cartoon: 50_000,
  series: 30_000,
  animseries: 15_000,
};

type Scored = Pick<Title, 'score10' | 'votes'>;

/**
 * Порядок топа: по оценке, которую показывает карточка, лучшие первыми; при равной выше
 * тот, у кого больше голосов (решение пользователя 29.12.2026, вместо взвешенной оценки
 * IMDb: с ней 9,4 стояло ниже 9,3).
 */
const byScore = (a: Scored, b: Scored) =>
  b.score10 - a.score10 || b.votes - a.votes;

/** Лучшие одного типа, лучшие первыми. */
export function topCandidates(
  titles: Iterable<Title>,
  kind: Kind,
  count: number,
): Title[] {
  const candidates: Title[] = [];
  for (const t of titles) {
    if (!t.adult && t.votes >= TOP_VOTES[kind] && kindOfTitle(t) === kind) {
      candidates.push(t);
    }
  }
  return candidates.sort(byScore).slice(0, count);
}

/** Место во «Всё»: тип и место в его топе, с 0. */
export type TopRef = [Kind, number];

/**
 * «Всё»: четыре топа, слитые в том же порядке, что и каждый из них (`byScore`); полная
 * ничья — в порядке типов, потом мест. Четырёх топов хватает: кто среди 250 лучших всех,
 * тот и среди 250 лучших своего типа.
 */
export function topOfAll(
  tops: Record<Kind, readonly unknown[]>,
  title: (kind: Kind, place: number) => Scored,
  count = 250,
): TopRef[] {
  const refs = KINDS.flatMap((kind) =>
    tops[kind].map((_, place) => ({
      ref: [kind, place] as TopRef,
      title: title(kind, place),
    })),
  );
  return refs
    .sort((a, b) => byScore(a.title, b.title))
    .slice(0, count)
    .map((r) => r.ref);
}

/** Голосов меньше — память о названии ничего не хранит: его оценка случайна. */
export const MIN_VOTES = 100;
const KEPT_TYPES = new Set(['movie', 'tvMovie', 'tvSeries', 'tvMiniSeries']);

/** Что хранит память: фильмы и сериалы, у которых хватает голосов. */
export function remembered(titles: Iterable<Title>): Title[] {
  const kept: Title[] = [];
  for (const t of titles) {
    if (KEPT_TYPES.has(t.type) && t.votes >= MIN_VOTES) kept.push(t);
  }
  return kept;
}
