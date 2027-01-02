// За какими записями следим, что у них нового и порядок списка «Ждётся». Чистая логика, общая у
// задачи, сайта и фейкового бэкенда. Задача запускает этот файл в Node как есть, поэтому пути —
// с «.ts», а из остального сайта берутся только типы.
import { afterBreak, cutDates, type Cut } from '../domain/cuts.ts';
import type { Item } from '../domain/types.ts';
import type { Dates, Ep, Later, News } from './news.ts';

/**
 * Под слежкой ли запись: слово пользователя, иначе сериал «Топчика» или «Смотрено» (у второго —
 * только сезоны, `newsFor`) или невышедшее. Брошенное и то, что лежит без списка, с одними
 * тегами, без слова пользователя молчит всегда.
 */
export function follows(item: Item, unreleased: boolean): boolean {
  if (item.follow !== undefined) return item.follow;
  if (!item.status || item.status === 'dropped') return false;
  return (
    unreleased ||
    (item.media === 'tv' &&
      (item.status === 'liked' || item.status === 'watched'))
  );
}

/** Сериал «Смотрено» без слова пользователя: о нём говорят только сезоны, и не в карусели. */
export const seasonsOnly = (item: Item): boolean =>
  item.follow === undefined && item.media === 'tv' && item.status === 'watched';

/** Ждали невышедшим: не вышло или дождались (`waited`) — под слежкой и без слова пользователя. */
export const awaited = (n: News | undefined): boolean =>
  Boolean(n?.unreleased || n?.waited);

/** Сериал закончен или закрыт: новых серий не будет. */
export const closed = (status: string | undefined): boolean =>
  status === 'Ended' || status === 'Canceled';

/** Серия с днём `day` начинает объявленное: она в его месяце и после перерыва. */
const starts = (
  { kind, when = '' }: Later,
  last: Ep | undefined,
  day: string,
): boolean =>
  kind !== 'movie' &&
  when.length > 4 &&
  day.startsWith(when.slice(0, 7)) &&
  last !== undefined &&
  afterBreak(last.day, day);

/**
 * Начало нового сезона у аниме, которое TMDB ведёт одним: следующая серия — та, что объявил
 * AniList, и номер сезона у него следующий по счёту. Память IMDb узнает границу только со своей
 * сборкой. `dates` — как у TMDB, `cuts` — границы из памяти.
 */
export function startOf(
  dates: Dates,
  cuts: readonly Cut[] | undefined,
  later: Later | undefined,
): Cut | undefined {
  if (!dates.next || dates.seasons?.length !== 1) return undefined;
  const { last, next } = cutDates(dates, cuts);
  return next!.season === last?.season &&
    later?.season === last.season + 1 &&
    starts(later, last, next!.day)
    ? [dates.next.episode - 1, dates.next.day]
    : undefined;
}

/**
 * Новости TMDB с тем, что объявил AniList (`later` со сроком); `last` — последняя вышедшая серия.
 * Дата TMDB точнее, остальное он знает хуже. Номер сезона от AniList — только следующий по счёту:
 * базы считают сезоны по-разному.
 */
export function withAnnounced(
  news: News,
  later: Later | undefined,
  last: Ep | undefined,
): News {
  if (later?.when === undefined) return news;
  const { kind, when } = later;
  const { next, later: own } = news;
  if (news.unreleased && !next) {
    return { ...news, later: { kind: 'season', season: 1, when } };
  }
  // «2027» — ещё не срок начала, а фильм выходит и посреди сезона.
  const dated = kind !== 'movie' && when.length > 4;
  // Начавшееся уже не объявлено: файл вчерашний или AniList молчит.
  if (dated && last && last.day.slice(0, when.length) >= when) return news;
  if (next) {
    // Номера у продолжения нет: день TMDB знает, но для него это очередная серия.
    return next.kind === 'episode' && starts(later, last, next.day)
      ? { ...news, later: { ...later, when: next.day } }
      : news;
  }
  if (kind === 'movie') return own && !when ? news : { ...news, later };
  const following = (last?.season ?? 0) + 1;
  const season = later.season === following ? following : own?.season;
  return {
    ...news,
    later: season ? { kind: 'season', season, when } : { kind: 'sequel', when },
  };
}

/** Сроки по времени: «2027» — после всех дней 2027-го, без срока ('') — последним. */
export const byWhen = (a = '', b = ''): number =>
  a.padEnd(10, '9').localeCompare(b.padEnd(10, '9'));

/** Объявленное на сегодня: срок прошёл, а выхода нет — срока больше нет. */
export const asOf = (later: Later, today: string): Later =>
  later.when && later.when < today.slice(0, later.when.length)
    ? { ...later, when: '' }
    : later;

/** День, когда запись легла в свой список; у старого импорта его нет. */
const listedOn = (item: Item): string | undefined =>
  (item.updated ?? item.added)?.slice(0, 10);

/**
 * Что из новостей сказать о записи. О сериале «Смотрено» — только новый сезон: начался, вышел
 * целиком или получил дату. Серии и трейлеры о нём молчат, а сезон, который уже шёл, когда
 * сериал отметили, — не новый: его посмотрели.
 */
export function newsFor(item: Item, news: News | undefined): News | undefined {
  if (!news || !seasonsOnly(item)) return news;
  const { season, next, later, status } = news;
  const listed = listedOn(item);
  return {
    ...(season && !(listed && season.day <= listed) && { now: season }),
    ...(next?.kind === 'season' && { next }),
    // Срок от месяца и точнее — уже дата.
    ...((later?.when?.length ?? 0) > 4 && { later }),
    ...(status && { status }),
  };
}

/** Новое: есть `now` позже `seen`, а без него — позже дня `updated` или `added`. */
export function isNew(item: Item, news: News | undefined): boolean {
  const day = news?.now?.day;
  if (!day) return false;
  const since = item.seen ?? listedOn(item);
  return !since || day > since;
}

/** Есть о чём сказать: вышедшее, с датой или объявленное без неё. */
export const hasNews = (n: News | undefined): boolean =>
  Boolean(n?.now || n?.next || n?.later);

export interface Waiting {
  item: Item;
  /** У вышедшего (`out`) — только оно: дата следующей серии среди вышедшего сбивала бы. */
  news: News;
  fresh: boolean;
  /** Стоит среди новых: новое или было новым, когда список открыли (`held`). */
  lead: boolean;
  /** Уже вышло: стоит среди новых, или впереди у записи ничего нет. */
  out: boolean;
}

/** Вышедшее — первым, новое впереди увиденного; за ним всё, что впереди. */
const rank = ({ lead, out }: Waiting): number => (lead ? 0 : out ? 1 : 2);

const whenOf = ({ next, later }: News) => next?.day ?? later?.when;

/** Внутри вышедшего свежее выше, впереди — ближайшее выше, без даты последним. */
function order(a: Waiting, b: Waiting): number {
  const group = rank(a) - rank(b);
  if (group) return group;
  if (a.out) {
    return (b.news.now?.day ?? '').localeCompare(a.news.now?.day ?? '');
  }
  return byWhen(whenOf(a.news), whenOf(b.news));
}

/**
 * Список «Ждётся»: вышедшее (новое, потом увиденное), с датой (ближайшее выше), без даты.
 * `held` — что было новым, когда список открыли: увиденное с тех пор остаётся на месте.
 */
export function waiting(
  items: readonly Item[],
  titles: Readonly<Record<string, News>>,
  held?: ReadonlySet<string>,
): Waiting[] {
  return items
    .flatMap((item) => {
      const filed = titles[item.id];
      const news = newsFor(item, filed);
      if (!news || !hasNews(news) || !follows(item, awaited(filed))) return [];
      const fresh = isNew(item, news);
      const { now } = news;
      const lead = fresh || (!!now && !!held?.has(item.id));
      const out = lead || (!!now && !news.next && !news.later);
      return [{ item, news: out ? { now } : news, fresh, lead, out }];
    })
    .sort(order);
}
