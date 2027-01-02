// Что вышло, что впереди и что без даты: «даты TMDB» записи и новости из них на сегодня. Чистая
// логика, общая у задачи, сайта и фейкового бэкенда. Задача запускает этот файл в Node как есть,
// поэтому пути — с «.ts», а из сайта берутся только типы. Дни — строки «ГГГГ-ММ-ДД».
import type { Cut } from '../domain/cuts.ts';
import type { Media } from '../domain/types.ts';
import type { TmdbDetails, TmdbEpisode } from '../tmdb/types.ts';
import { closed } from './rule.ts';

/** Сколько дней вышедшее остаётся новостью. */
export const FRESH = 60;
/** Сколько дней премьера без дат проката ещё не считается выходом. */
const YEAR = 365;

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
  /**
   * Основная дата TMDB у фильма, у которого среди дат выхода одни премьеры (тип 1): обычно это день
   * фестиваля, а не проката.
   */
  premiere?: string;
  digital?: string;
  /** День последнего трейлера. */
  trailer?: string;
  status?: string;
}

export type NowKind =
  'episode' | 'season' | 'finale' | 'digital' | 'cinema' | 'trailer';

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
}

export interface Later {
  /** Сезон или сам невышедший фильм; `sequel` и `movie` — продолжение сериала: серии или фильм. */
  kind: 'season' | 'film' | 'sequel' | 'movie';
  season?: number;
  /**
   * Срок, сколько о нём известно: «2027-10», «2027», ''. Есть только у того, что сказал AniList
   * (`anime.ts`).
   */
  when?: string;
}

export interface News {
  now?: Now;
  /**
   * Последнее о сезоне: начался или вышел целиком. `now` с ним расходится, когда в сезоне вышли
   * следующие серии; им живут сериалы «Смотрено» (`newsFor`).
   */
  season?: Now;
  next?: Next;
  later?: Later;
  /** Начало сезона слитого аниме, которого память IMDb ещё не знает (`startOf`). */
  start?: Cut;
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
 * невышедшим. Где кроме неё есть только премьера, она — `premiere`, а не кино.
 */
function filmDates(
  raw: TmdbDetails,
): Pick<Dates, 'cinema' | 'premiere' | 'digital'> {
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
  const shown = first(2, 3) ?? first(5, 6);
  const main = dayOf(raw.release_date);
  const festival = !shown && first(1) !== undefined;
  return {
    cinema: shown ?? (festival ? undefined : main),
    premiere: festival ? main : undefined,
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
  // Начавшимся считается сезон, у которого вышли серии: один прошедший день сезона — ещё не выход.
  // Последней серии TMDB не назвал (спецвыпуск) — остаются дни сезонов.
  const running = (passed ?? last)?.season;
  const started: Now[] = seasons.flatMap(({ n, day }) =>
    day && (running === undefined || n <= running)
      ? [{ kind: 'season', season: n, day }]
      : [],
  );
  news.season = latest(
    [...out.filter(({ kind }) => kind !== 'episode'), ...started],
    today,
  );
  if (running === undefined) out.push(...started);
  // Пока сезон идёт, трейлер не новость: он стёр бы вышедшую серию.
  const airing = coming !== undefined && coming.season === last?.season;
  if (dates.trailer && !airing) {
    out.push({ kind: 'trailer', day: dates.trailer });
  }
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

  // Закрытый сериал: сезон без даты уже не выйдет, а без серий в TMDB он всё равно вышел.
  const over = closed(dates.status);
  const undated = ahead.find((season) => season.day === null);
  if (undated && !over) news.later = { kind: 'season', season: undated.n };

  // Последней серией TMDB бывает спецвыпуск, его мы не берём: тогда о вышедшем говорят сезоны.
  const released =
    over ||
    last ||
    passed ||
    seasons.some(({ day }) => day !== null && day <= today);
  if (!released) news.unreleased = true;
  return news;
}

function filmNews(dates: Dates, today: string): News {
  const { premiere, digital, trailer } = dates;
  // Премьера впереди — дата как дата; прошедшая — ещё не выход, пока ей нет года: фестиваль бывает
  // задолго до проката, а даты проката у TMDB появляются позже.
  const festival =
    premiere !== undefined &&
    premiere <= today &&
    premiere > addDays(today, -YEAR);
  const cinema = dates.cinema ?? (festival ? undefined : premiere);
  // Дат нет, а TMDB говорит «вышел»: старый фильм, о датах которого он не знает.
  const known = dates.status === 'Released' && !festival;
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
  if (!cinema && !digital && !known) news.later = { kind: 'film' };
  if (releases.length === 0 && !known) news.unreleased = true;
  return news;
}

export function newsOf(media: Media, dates: Dates, today: string): News {
  const news =
    media === 'movie' ? filmNews(dates, today) : seriesNews(dates, today);
  if (dates.status) news.status = dates.status;
  if (!news.now) delete news.now;
  if (!news.season) delete news.season;
  if (!news.next) delete news.next;
  return news;
}
