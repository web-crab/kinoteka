// Что вышло, что впереди и что без даты: «даты TMDB» записи и новости из них на сегодня. Чистая
// логика, общая у задачи, сайта и фейкового бэкенда. Задача запускает этот файл в Node как есть,
// поэтому пути — с «.ts», а из сайта берутся только типы. Дни — строки «ГГГГ-ММ-ДД».
import type { Media } from '../domain/types.ts';
import type { TmdbDetails, TmdbEpisode } from '../tmdb/types.ts';

/** Сколько дней вышедшее остаётся новостью. */
export const FRESH = 60;

export interface Ep {
  season: number;
  episode: number;
  day: string;
  finale?: true;
}

/** Что TMDB знает о датах записи; от сегодняшнего дня не зависит. */
export interface Dates {
  last?: Ep;
  next?: Ep;
  /** Сезоны без нулевого: номер и день премьеры, null — дня нет. */
  seasons?: { n: number; day: string | null }[];
  cinema?: string;
  digital?: string;
  /** День последнего трейлера. */
  trailer?: string;
  status?: string;
}

export type NowKind =
  'episode' | 'season' | 'finale' | 'digital' | 'cinema' | 'trailer' | 'ended';

export interface Now {
  kind: NowKind;
  day: string;
  season?: number;
  episode?: number;
}

export interface Next {
  kind: 'episode' | 'season' | 'cinema' | 'digital';
  day: string;
  season?: number;
  episode?: number;
  moved?: true;
}

export interface Later {
  kind: 'season' | 'film';
  season?: number;
}

export interface News {
  now?: Now;
  next?: Next;
  later?: Later;
  unreleased?: true;
  /** Ждали невышедшим: под слежкой и после выхода, пока есть новости. */
  waited?: true;
  status?: string;
}

/** День через `days` от `day`: «2026-12-25», 60 → «2027-02-23». */
export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

const dayOf = (stamp: string | null | undefined): string | undefined =>
  stamp?.slice(0, 10) || undefined;

const earliest = (days: string[]): string | undefined => days.sort()[0];

/** Серия из ответа о сериале; без дня и спецвыпуски (сезон 0) — нет. */
function epOf(raw: TmdbEpisode | null | undefined): Ep | undefined {
  const day = dayOf(raw?.air_date);
  if (!day || !raw?.season_number || !raw.episode_number) return undefined;
  const ep: Ep = {
    season: raw.season_number,
    episode: raw.episode_number,
    day,
  };
  if (raw.episode_type === 'finale') ep.finale = true;
  return ep;
}

/**
 * Даты кино и цифры (тип 4) — самые ранние по всем странам. Не было проката (типы 2 и 3) — за кино
 * идут диски и ТВ (5 и 6), а без них основная дата TMDB: давно вышедший фильм не должен выглядеть
 * невышедшим.
 */
function filmDates(raw: TmdbDetails): Pick<Dates, 'cinema' | 'digital'> {
  const all = (raw.release_dates?.results ?? []).flatMap(
    (country) => country.release_dates ?? [],
  );
  const first = (...types: number[]) =>
    earliest(
      all.flatMap((release) => {
        const day = dayOf(release.release_date);
        return day && types.includes(release.type ?? 0) ? [day] : [];
      }),
    );
  return {
    cinema: first(2, 3) ?? first(5, 6) ?? dayOf(raw.release_date),
    digital: first(4),
  };
}

export function datesOf(media: Media, raw: TmdbDetails): Dates {
  const dates: Dates =
    media === 'movie'
      ? filmDates(raw)
      : {
          last: epOf(raw.last_episode_to_air),
          next: epOf(raw.next_episode_to_air),
          seasons: raw.seasons
            ?.filter((season) => season.season_number > 0)
            .map((season) => ({
              n: season.season_number,
              day: dayOf(season.air_date) ?? null,
            })),
        };
  dates.trailer = raw.videos?.results
    ?.flatMap((video) => {
      const day = dayOf(video.published_at);
      return video.type === 'Trailer' && day ? [day] : [];
    })
    .sort()
    .at(-1);
  dates.status = raw.status;
  // Чего TMDB не знает, того и в файле нет.
  return Object.fromEntries(
    Object.entries(dates).filter(([, value]) => value !== undefined),
  );
}

/** Самое свежее из вышедшего; в один день серия и выход важнее трейлера, цифра — кино. */
function latest(candidates: Now[], today: string): Now | undefined {
  const from = addDays(today, -FRESH);
  let now: Now | undefined;
  // Порядок кандидатов — по важности: при равных днях остаётся первый.
  for (const next of candidates) {
    if (next.day > today || next.day < from) continue;
    if (!now || next.day > now.day) now = next;
  }
  return now;
}

/** Вышедшая серия как новость: финал, начало сезона или просто серия. */
function outOf({ season, episode, day, finale }: Ep): Now {
  const kind = finale ? 'finale' : episode === 1 ? 'season' : 'episode';
  return { kind, day, season, episode };
}

function seriesNews(dates: Dates, today: string): News {
  const { last, next, seasons = [] } = dates;
  const news: News = {};
  // Данные не свежие: день серии из «next» уже прошёл — она вышла.
  const coming = next && next.day >= today ? next : undefined;
  const passed = coming ? undefined : next;
  // «passed» новее «last», поэтому при равных днях стоит первой.
  const out: Now[] = [passed, last].flatMap((ep) => (ep ? [outOf(ep)] : []));
  if (dates.trailer) out.push({ kind: 'trailer', day: dates.trailer });
  news.now = latest(out, today);

  // Впереди — сезоны новее последнего вышедшего и того, чья серия уже с датой.
  const after = Math.max(last?.season ?? 0, next?.season ?? 0);
  const ahead = seasons
    .filter((season) => season.n > after)
    .sort((a, b) => a.n - b.n);

  if (coming) {
    news.next =
      coming.episode === 1
        ? { kind: 'season', season: coming.season, day: coming.day }
        : {
            kind: 'episode',
            season: coming.season,
            episode: coming.episode,
            day: coming.day,
          };
  } else {
    const dated = ahead
      .flatMap(({ n, day }) => (day && day >= today ? [{ n, day }] : []))
      .sort((a, b) => a.day.localeCompare(b.day))[0];
    if (dated) news.next = { kind: 'season', season: dated.n, day: dated.day };
  }

  const undated = ahead.find((season) => season.day === null);
  if (undated) news.later = { kind: 'season', season: undated.n };

  // Последней серией TMDB бывает спецвыпуск, его мы не берём: тогда о вышедшем говорят сезоны.
  const released =
    last || passed || seasons.some(({ day }) => day !== null && day <= today);
  if (!released) news.unreleased = true;
  return news;
}

function filmNews(dates: Dates, today: string): News {
  const { cinema, digital, trailer } = dates;
  const news: News = {};
  const releases: Now[] = [];
  const ahead: Next[] = [];
  // Цифра раньше кино: при равных днях новость о ней.
  for (const [kind, day] of [
    ['digital', digital],
    ['cinema', cinema],
  ] as const) {
    if (!day) continue;
    if (day <= today) releases.push({ kind, day });
    else ahead.push({ kind, day });
  }
  const out = trailer
    ? [...releases, { kind: 'trailer' as const, day: trailer }]
    : releases;
  news.now = latest(out, today);
  news.next = ahead.sort((a, b) => a.day.localeCompare(b.day))[0];
  if (!cinema && !digital) news.later = { kind: 'film' };
  if (releases.length === 0) news.unreleased = true;
  return news;
}

export function newsOf(media: Media, dates: Dates, today: string): News {
  const news =
    media === 'movie' ? filmNews(dates, today) : seriesNews(dates, today);
  if (dates.status) news.status = dates.status;
  if (!news.now) delete news.now;
  if (!news.next) delete news.next;
  return news;
}
