// «Ждётся» для экранов: follow.json поверх нынешнего каталога. Всё считается из того, что в
// каталоге сейчас, поэтому выключенное «Следить» действует сразу, а не со следующей сборкой файла.
import { useCatalog } from '../app/context';
import { itemOf } from './domain/catalog';
import type { Catalog, Item } from './domain/types';
import type { FollowFile } from './follow/job';
import type { News } from './follow/news';
import { useFollowFile } from './follow/queries';
import { follows, isNew, waiting, type Waiting } from './follow/rule';

/**
 * Под слежкой ли запись каталога. Дождавшееся (`waited`) остаётся под слежкой и после выхода,
 * пока есть новости. Не из каталога — нет, что бы ни помнил вчерашний файл.
 */
function followedIn(
  catalog: Catalog,
  file: FollowFile | null,
  item: Item,
): boolean {
  const record = itemOf(catalog, item.id);
  const news = file?.titles[item.id];
  return record
    ? follows(record, news?.unreleased === true || news?.waited === true)
    : false;
}

/** Для карточки: новость записи под слежкой, пока её не видели. Список для этого не собирается. */
export function useFreshNews(): (id: string) => News | undefined {
  const { catalog } = useCatalog();
  const { file } = useFollowFile();
  return (id) => {
    const record = itemOf(catalog, id);
    const news = file?.titles[id];
    return record && followedIn(catalog, file, record) && isNew(record, news)
      ? news
      : undefined;
  };
}

export interface Following {
  list: readonly Waiting[];
  /** Сколько нового. */
  fresh: number;
  newsOf(id: string): News | undefined;
  /** Под слежкой ли: правило плюс «невышедшее» из файла. Работает и для записи не из каталога. */
  followed(item: Item): boolean;
  /** Невышедшие записи каталога: их нет в кубике, полках и случайной части карусели. */
  unreleased: ReadonlySet<string>;
  /** Файл прочитан или взять его неоткуда. */
  settled: boolean;
}

export function useFollowing(): Following {
  const { catalog } = useCatalog();
  const { file, settled } = useFollowFile();
  const titles = file?.titles ?? {};
  const list = waiting(catalog.items, titles);
  return {
    list,
    fresh: list.filter((w) => w.fresh).length,
    newsOf: (id) => titles[id],
    followed: (item) => followedIn(catalog, file, item),
    unreleased: new Set(
      catalog.items.flatMap((item) =>
        titles[item.id]?.unreleased ? [item.id] : [],
      ),
    ),
    settled,
  };
}
