import { delMany, get, keys, set } from 'idb-keyval';
import type { RawReviews } from './client';

const MONTH = 30 * 24 * 60 * 60 * 1000;

/** Рецензии одного фильма на устройстве. */
export interface SavedReviews {
  /** Когда пришла первая страница, мс. */
  at: number;
  /** Номер фильма на Кинопоиске. */
  id: number;
  /** Ответы Кинопоиска как есть: поменяется маппер — копия годится и новому. */
  pages: RawReviews[];
}

/** Где устройство держит рецензии; `title` — «movie/603». */
export interface ReviewsDisk {
  /** Не старше месяца; закрытая IndexedDB читается как «ничего не сохранено». */
  read(title: string): Promise<SavedReviews | undefined>;
  write(title: string, saved: SavedReviews): Promise<void>;
  drop(): Promise<void>;
}

/** Срок — в ключе: чтобы найти старые, сами рецензии, сотни килобайт на фильм, не читают. */
type Key = [name: string, title: string, at: number];

/**
 * Рецензии в IndexedDB, фильм — своя запись, отдельно от кэша запросов: тот читается целиком при
 * старте и целиком же пишется. Старше месяца выбрасываются, когда открывают рецензии любого фильма.
 */
export function idbReviews(prefix: string): ReviewsDisk {
  const name = `${prefix}reviews`;
  const own = async () =>
    (await keys()).filter(
      (key): key is Key => Array.isArray(key) && key[0] === name,
    );
  return {
    async read(title) {
      try {
        const all = await own();
        const old = all.filter(([, , at]) => Date.now() - at > MONTH);
        if (old.length) await delMany(old);
        const key = all.find((k) => k[1] === title && !old.includes(k));
        return key && (await get<SavedReviews>(key));
      } catch {
        return undefined;
      }
    },
    write: (title, saved) =>
      set([name, title, saved.at] satisfies Key, saved).catch(() => {}),
    drop: async () => {
      try {
        await delMany(await own());
      } catch {
        // IndexedDB недоступна: ничего и не сохранялось.
      }
    },
  };
}
