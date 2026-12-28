import { del, get, set } from 'idb-keyval';
import { isDeviceMemory, type DeviceMemory } from './memory';

/** Память IMDb на устройстве, уже разобранная. */
export interface SavedMemory {
  /** sha файла, из которого она. */
  sha: string;
  /** Когда GitHub в последний раз спрашивали о sha, мс. */
  checked: number;
  memory: DeviceMemory;
}

/**
 * Где устройство держит память: отдельно от кэша запросов. Тот пишется через секунду после
 * каждой карточки, а память — это мегабайты, которые меняются раз в месяц.
 */
export interface MemoryDisk {
  read(): Promise<SavedMemory | undefined>;
  write(m: SavedMemory): Promise<void>;
  drop(): Promise<void>;
}

/**
 * IndexedDB под `${prefix}imdb`. Закрытая IndexedDB читается как пустая, и копия другого вида
 * (прежний сайт держал там текст файла) тоже: файл приходит заново.
 */
export function idbMemoryDisk(prefix: string): MemoryDisk {
  const key = `${prefix}imdb`;
  return {
    async read() {
      const saved = await get<SavedMemory>(key).catch(() => undefined);
      return isDeviceMemory(saved?.memory) ? saved : undefined;
    },
    write: (m) => set(key, m).catch(() => {}),
    drop: () => del(key).catch(() => {}),
  };
}

/** Тесты и `npm run dev`: память живёт, пока открыта страница. */
export function inMemoryDisk(): MemoryDisk {
  let saved: SavedMemory | undefined;
  return {
    read: async () => saved,
    write: async (m) => {
      saved = m;
    },
    drop: async () => {
      saved = undefined;
    },
  };
}
