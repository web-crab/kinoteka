// «Ждётся» для экранов: follow.json поверх нынешнего каталога. Всё считается из того, что в
// каталоге сейчас, поэтому выключенное «Следить» действует сразу, а не со следующей сборкой файла.
import { useCatalog } from '../app/context';
import { itemOf } from './domain/catalog';
import type { News } from './follow/news';
import { useFollowFile } from './follow/queries';
import {
  awaited,
  follows,
  isNew,
  newsFor,
  waiting,
  type Waiting,
} from './follow/rule';
import { useHeldAt } from './owned';

const NONE: Readonly<Record<string, News>> = {};

/** Для карточки: новость записи под слежкой, пока её не видели. Список для этого не собирается. */
export function useFreshNews(): (id: string) => News | undefined {
  const { catalog } = useCatalog();
  const { file } = useFollowFile();
  return (id) => {
    const record = itemOf(catalog, id);
    const filed = file?.titles[id];
    if (!record || !follows(record, awaited(filed))) return undefined;
    const news = newsFor(record, filed);
    return isNew(record, news) ? news : undefined;
  };
}

export interface Following {
  /** Увиденное остаётся на месте до нового файла: «Назад» возвращает пульт на ту же карточку. */
  list: readonly Waiting[];
  /** Сколько нового. */
  fresh: number;
  /** Невышедшие записи каталога: их нет в кубике, полках и случайной части карусели. */
  unreleased: ReadonlySet<string>;
  /** Файл прочитан или взять его неоткуда. */
  settled: boolean;
}

export function useFollowing(): Following {
  const { catalog } = useCatalog();
  const { file, settled } = useFollowFile();
  const titles = file?.titles ?? NONE;
  const held = useHeldAt(
    file,
    () =>
      new Set(
        waiting(catalog.items, titles).flatMap((w) =>
          w.fresh ? [w.item.id] : [],
        ),
      ),
  );
  const list = waiting(catalog.items, titles, held);
  return {
    list,
    fresh: list.filter((w) => w.fresh).length,
    unreleased: new Set(
      catalog.items.flatMap((item) =>
        titles[item.id]?.unreleased ? [item.id] : [],
      ),
    ),
    settled,
  };
}
