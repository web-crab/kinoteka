import { kindOf } from '../domain/catalog';
import type { Item, Media } from '../domain/types';
import type { TmdbCredit, TmdbListItem, TmdbSearchResponse } from './types';

export const isMedia = (v: unknown): v is Media => v === 'movie' || v === 'tv';

/** Фильм или сериал TMDB как запись каталога; тип — по genre_ids или genres. */
export function toItem(raw: TmdbListItem, media?: Media): Item {
  const m = media ?? (raw.media_type === 'tv' ? 'tv' : 'movie');
  const genres = raw.genre_ids ?? raw.genres?.map((g) => g.id) ?? [];
  return {
    id: `${m}:${raw.id}`,
    tmdb: raw.id,
    media: m,
    kind: kindOf(m, genres),
    title:
      raw.title || raw.name || raw.original_title || raw.original_name || '',
    orig: raw.original_title || raw.original_name || '',
    year: (raw.release_date || raw.first_air_date || '').slice(0, 4),
    poster: raw.poster_path || '',
  };
}

/** Похожее с тем, что нужно баннеру; '' — нет. */
export interface Suggestion {
  item: Item;
  /** Главный кадр: у TMDB это тот, за который больше голосов. */
  backdrop: string;
  about: string;
}

export const toSuggestion = (raw: TmdbListItem, media: Media): Suggestion => ({
  item: toItem(raw, media),
  backdrop: raw.backdrop_path || '',
  about: (raw.overview ?? '').trim(),
});

/** Пути картинок TMDB: главная, за ней остальные, каждая один раз. */
export const picturesOf = (
  main: string | null | undefined,
  rest: readonly { file_path?: string | null }[] = [],
): string[] => [
  ...new Set(
    [main, ...rest.map((p) => p.file_path)].filter((p): p is string =>
      Boolean(p),
    ),
  ),
];

export type Sex = 'man' | 'woman';

/** Пол по числу TMDB: 1 — женщина, 2 — мужчина; не указан или другой — undefined. */
export const sexOf = (gender: number | undefined): Sex | undefined =>
  gender === 1 ? 'woman' : gender === 2 ? 'man' : undefined;

/** Чем человек известен, строкой под лицом; у редких профессий — ничего. */
const DEPARTMENTS = new Map([
  ['Acting', 'Актёр'],
  ['Directing', 'Режиссёр'],
  ['Writing', 'Сценарист'],
  ['Production', 'Продюсер'],
  ['Sound', 'Композитор'],
  ['Camera', 'Оператор'],
  ['Editing', 'Монтажёр'],
]);

function departmentOf(r: TmdbListItem): string {
  const dep = r.known_for_department ?? '';
  if (dep === 'Acting' && sexOf(r.gender) === 'woman') return 'Актриса';
  return DEPARTMENTS.get(dep) ?? '';
}

/** Каждый один раз, на первом своём месте. */
const once = <T extends { id: unknown }>(list: readonly T[]): T[] => [
  ...new Map(list.map((x) => [x.id, x])).values(),
];

/**
 * Страницы поиска или трендов одним ответом, надвое: фильмы и сериалы, затем люди, те и
 * другие в порядке TMDB. Кого TMDB повторяет на следующей странице — один раз.
 */
export function searchResults(...pages: TmdbSearchResponse[]): {
  items: Item[];
  people: PersonRef[];
} {
  const items: Item[] = [];
  const people: PersonRef[] = [];
  for (const r of pages.flatMap((p) => p.results)) {
    if (isMedia(r.media_type)) items.push(toItem(r));
    else if (r.media_type === 'person') {
      people.push({
        id: r.id,
        name: r.name || '',
        photo: r.profile_path || '',
        sex: sexOf(r.gender),
        sub: departmentOf(r),
      });
    }
  }
  return { items: once(items), people: once(people) };
}

export interface PersonRef {
  id: number;
  name: string;
  photo: string;
  /** undefined: TMDB не знает; решает, какая заглушка встанет вместо фото. */
  sex: Sex | undefined;
  sub: string;
}

// Ток-шоу (10767) и новости (10763) — появления, а не роли.
const SHOW_GENRES = [10763, 10767];
// «Self», «Himself (voice)», «Сам себя»…, но не «Саманта» и не «Selfridge».
const SELF = /^(himself|herself|self|себя|сама?)(?![\p{L}])/iu;

/** Роль, а не появление: не ток-шоу, не новости, не «Self». */
export const isActing = (x: TmdbCredit): boolean =>
  !(x.genre_ids ?? []).some((g) => SHOW_GENRES.includes(g)) &&
  !SELF.test(x.character || '');
