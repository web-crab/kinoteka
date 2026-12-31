import { useQueries } from '@tanstack/react-query';
import { useCatalog } from '../app/context';
import { useCards, useTop } from './cards';
import type { Card } from './domain/card';
import { chance } from './domain/dice';
import { visibleItems } from './domain/filters';
import { dayOf } from './domain/schedule';
import { shelves, type Shelf } from './domain/shelves';
import type { Item } from './domain/types';
import { seasonsOnly } from './follow/rule';
import { useFollowing } from './following';
import { useMemory } from './memory/queries';
import { useHeldAt, useOwnedAt } from './owned';
import { useTmdb } from './sources';
import { titleOptions } from './tmdb/windowQueries';

/**
 * Зерно случайного порядка: берётся при загрузке сайта, поэтому карусель показывает те же
 * записи при каждом возврате на главную и другие после перезагрузки.
 */
const SEED = Math.floor(Math.random() * 2 ** 32);

export interface Home {
  /** Карусель: новое, затем случайные записи; пусто, пока не ответили память и «Ждётся». */
  carousel: readonly Card[];
  /** Полки по порядку страницы; пусто, пока не прочитана память. */
  shelves: Shelf[];
  /** «Напотом» было пусто, когда страницу открыли; пока память читается — нет. */
  empty: boolean;
}

/**
 * Главная: «Напотом» каруселью и полками (`shelves`) и общий топ-250 без записей каталога.
 * Всё из каталога и памяти, не спрашивая TMDB. Новое из «Ждётся» (любой список) ведёт
 * карусель, невышедшего нет ни на полках, ни среди случайных слайдов. Файла «Ждётся» ждёт
 * только карусель: случайные слайды новое тут же сменило бы. Порядок карусели один до
 * перезагрузки сайта (`SEED`), двух полок — весь день. Запись, добавленная с полки топа, остаётся
 * на месте со своим списком на карточке, а на полки «Напотом» попадает, когда страницу откроют
 * снова.
 */
export function useHome(): Home {
  const { catalog } = useCatalog();
  const { settled } = useMemory();
  const { cards } = useCards(visibleItems(catalog, { status: 'later' }));
  const { list, unreleased, settled: told } = useFollowing();
  // Новость на этих карточках ставит сама `useCards`. Мест в карусели пять: новые сезоны
  // «Смотрено» их не занимают, они в «Ждётся» и плашкой на карточке.
  const fresh = useCards(
    list.filter((w) => w.lead && !seasonsOnly(w.item)).map((w) => w.item),
  );
  const top = useTop('all');
  const owned = useOwnedAt();
  // День, когда страницу открыли: в полночь полки под рукой не меняются.
  const today = useHeldAt(null, () =>
    Number(dayOf(new Date()).replaceAll('-', '')),
  );
  if (!settled) return { carousel: [], shelves: [], empty: false };
  const later = cards.filter((c) => owned.has(c.item.id));
  const home = shelves({
    later: later.filter((c) => !unreleased.has(c.item.id)),
    unseen: top.items.filter((i) => !owned.has(i.id)).map(top.cardOf),
    fresh: fresh.cards,
    now: new Date(),
    chance: (id) => chance(SEED, id),
    daily: (id) => chance(today, id),
  });
  return {
    ...home,
    carousel: told ? home.carousel : [],
    empty: !later.length,
  };
}

/**
 * Кадры записей карусели по id: каждый из ответа окна записи, тем же запросом, поэтому её
 * окно открывается сразу, а диск хранит ответ как ответ окна. Кадра нет, пока TMDB не
 * ответил, при ошибке и когда его нет у TMDB: карусель показывает запись на ровном поле.
 * Спрашивают о первых `count`; кадр, который уже есть, стоит и у остальных.
 */
export function useFrames(
  items: readonly Item[],
  count: number,
): ReadonlyMap<string, string> {
  const tmdb = useTmdb();
  const answers = useQueries({
    queries: items.map((item, i) => ({
      ...titleOptions(tmdb, item.media, item.tmdb),
      enabled: i < count,
    })),
  });
  const frames = new Map<string, string>();
  items.forEach((item, i) => {
    const backdrop = answers[i]?.data?.backdrop;
    if (backdrop) frames.set(item.id, backdrop);
  });
  return frames;
}
