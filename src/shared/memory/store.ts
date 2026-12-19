import { del, get, set } from 'idb-keyval';

/** The memory file as the device keeps it. */
export interface SavedMemory {
  sha: string;
  /** When GitHub was last asked for its sha, ms. */
  checked: number;
  text: string;
}

/**
 * Where the device keeps the memory: apart from the query cache, which is written anew
 * a second after each card, while the memory is a megabyte that changes once a month.
 */
export interface MemoryDisk {
  read(): Promise<SavedMemory | undefined>;
  write(m: SavedMemory): Promise<void>;
  drop(): Promise<void>;
}

/** IndexedDB under `${prefix}imdb`; a blocked IndexedDB reads as nothing saved. */
export function idbMemoryDisk(prefix: string): MemoryDisk {
  const key = `${prefix}imdb`;
  return {
    read: () => get<SavedMemory>(key).catch(() => undefined),
    write: (m) => set(key, m).catch(() => {}),
    drop: () => del(key).catch(() => {}),
  };
}

/** Tests and `npm run dev`: the memory lives as long as the page. */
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
