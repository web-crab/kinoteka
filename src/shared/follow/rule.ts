// За какими записями следим, что у них нового и порядок списка «Ждётся». Чистая логика, общая у
// задачи, сайта и фейкового бэкенда. Задача запускает этот файл в Node как есть, поэтому пути —
// с «.ts», а из сайта берутся только типы.
import type { Item } from '../domain/types.ts';
import type { News } from './news.ts';

/** Под слежкой ли запись: слово пользователя, иначе сериал «Топчика» или невышедшее. */
export function follows(item: Item, unreleased: boolean): boolean {
  return (
    item.follow ??
    (unreleased || (item.media === 'tv' && item.status === 'liked'))
  );
}

/** Ждали невышедшим: не вышло или дождались (`waited`) — под слежкой и без слова пользователя. */
export const awaited = (n: News | undefined): boolean =>
  Boolean(n?.unreleased || n?.waited);

/** Сериал закончен или закрыт: новых серий не будет. */
export const closed = (status: string | undefined): boolean =>
  status === 'Ended' || status === 'Canceled';

/** Новое: есть `now` позже `seen`, а без него — позже дня `updated` или `added`. */
export function isNew(item: Item, news: News | undefined): boolean {
  const day = news?.now?.day;
  if (!day) return false;
  const since = item.seen ?? (item.updated ?? item.added)?.slice(0, 10);
  return !since || day > since;
}

/** Есть о чём сказать: вышедшее, с датой или объявленное без неё. */
export const hasNews = (n: News | undefined): boolean =>
  Boolean(n?.now || n?.next || n?.later);

export interface Waiting {
  item: Item;
  news: News;
  fresh: boolean;
}

/** Новое — первым, за ним всё с датой, потом остальное. */
const rank = ({ fresh, news }: Waiting): number =>
  fresh ? 0 : news.next ? 1 : 2;

/** Внутри новых свежее выше, внутри дат ближайшее выше. */
function order(a: Waiting, b: Waiting): number {
  const group = rank(a) - rank(b);
  if (group) return group;
  if (a.fresh) return b.news.now!.day.localeCompare(a.news.now!.day);
  return a.news.next?.day.localeCompare(b.news.next!.day) ?? 0;
}

/** Список «Ждётся»: новое (свежее выше), с датой (ближайшее выше), без даты. */
export function waiting(
  items: readonly Item[],
  titles: Readonly<Record<string, News>>,
): Waiting[] {
  return items
    .flatMap((item) => {
      const news = titles[item.id];
      return news && hasNews(news) && follows(item, awaited(news))
        ? [{ item, news, fresh: isNew(item, news) }]
        : [];
    })
    .sort(order);
}
