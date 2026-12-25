import { del, get, set } from 'idb-keyval';

/** Файл репозитория с данными (память IMDb или follow.json), как его хранит устройство. */
export interface SavedMemory {
  sha: string;
  /** Когда у GitHub в последний раз спрашивали его sha, мс. */
  checked: number;
  text: string;
}

/**
 * Где устройство держит такой файл: отдельно от кэша запросов — тот переписывается заново через
 * секунду после каждой карточки, а память весит мегабайт и меняется раз в месяц.
 */
export interface MemoryDisk {
  read(): Promise<SavedMemory | undefined>;
  write(m: SavedMemory): Promise<void>;
  drop(): Promise<void>;
}

/** IndexedDB под `${prefix}${name}`; закрытая IndexedDB читается как «ничего не сохранено». */
export function idbMemoryDisk(prefix: string, name = 'imdb'): MemoryDisk {
  const key = `${prefix}${name}`;
  return {
    read: () => get<SavedMemory>(key).catch(() => undefined),
    write: (m) => set(key, m).catch(() => {}),
    drop: () => del(key).catch(() => {}),
  };
}

/** Тесты и `npm run dev`: файл живёт, пока живёт страница. */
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

/**
 * Файл репозитория с данными через копию на устройстве. Копия моложе `maxAge` годится сразу;
 * иначе `ask` спрашивается с её sha, а сам файл приходит, только когда изменился. Без сети —
 * копия; нет файла — ничего, и копия выбрасывается. `parse` получает разобранный JSON; текст,
 * который не разобрать, — тоже ничего.
 */
export async function readThrough<T>(
  disk: MemoryDisk,
  maxAge: number,
  ask: (
    known: string | undefined,
  ) => Promise<{ sha: string; text: string | null } | null>,
  parse: (raw: unknown) => T | null,
): Promise<T | null> {
  const parsed = (file: SavedMemory | undefined): T | null => {
    if (!file) return null;
    try {
      return parse(JSON.parse(file.text));
    } catch {
      return null;
    }
  };
  const saved = await disk.read();
  if (saved && Date.now() - saved.checked < maxAge) return parsed(saved);
  let answer;
  try {
    answer = await ask(saved?.sha);
  } catch {
    return parsed(saved);
  }
  if (!answer) {
    await disk.drop();
    return null;
  }
  const next = {
    sha: answer.sha,
    checked: Date.now(),
    text: answer.text ?? saved?.text ?? '',
  };
  await disk.write(next);
  return parsed(next);
}
