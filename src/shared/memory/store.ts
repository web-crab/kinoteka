import { del, get, set } from 'idb-keyval';
import { isDeviceMemory, type DeviceMemory } from './memory';

/** Файл репозитория с данными, как его хранит устройство. */
interface Saved {
  sha: string;
  /** Когда у GitHub в последний раз спрашивали его sha, мс. */
  checked: number;
}

/** Память IMDb, уже разобранная. */
export interface SavedMemory extends Saved {
  memory: DeviceMemory;
}

/** follow.json как есть: он маленький. */
export interface SavedText extends Saved {
  text: string;
}

/**
 * Где устройство держит такой файл: отдельно от кэша запросов. Тот пишется через секунду после
 * каждой карточки, а память — это мегабайты, которые меняются раз в месяц.
 */
export interface FileDisk<T extends Saved> {
  read(): Promise<T | undefined>;
  write(file: T): Promise<void>;
  drop(): Promise<void>;
}

/** IndexedDB под `key`; закрытая IndexedDB читается как «ничего не сохранено». */
export function idbDisk<T extends Saved>(key: string): FileDisk<T> {
  return {
    read: () => get<T>(key).catch(() => undefined),
    write: (file) => set(key, file).catch(() => {}),
    drop: () => del(key).catch(() => {}),
  };
}

/** Копия памяти другого вида (прежний сайт держал там текст файла) — как никакой: файл приходит заново. */
export function idbMemoryDisk(prefix: string): FileDisk<SavedMemory> {
  const disk = idbDisk<SavedMemory>(`${prefix}imdb`);
  return {
    ...disk,
    async read() {
      const saved = await disk.read();
      return isDeviceMemory(saved?.memory) ? saved : undefined;
    },
  };
}

/** Тесты и `npm run dev`: файл живёт, пока живёт страница. */
export function inMemoryDisk<T extends Saved>(): FileDisk<T> {
  let saved: T | undefined;
  return {
    read: async () => saved,
    write: async (file) => {
      saved = file;
    },
    drop: async () => {
      saved = undefined;
    },
  };
}

/** Что прочитано; `confirmed` false — GitHub не ответил, и это копия, которую он не подтвердил. */
export interface Read<T> {
  value: T | null;
  confirmed: boolean;
}

/**
 * Файл репозитория с данными через копию на устройстве. Копия моложе `maxAge` годится сразу;
 * иначе `ask` спрашивается с её sha, а сам файл приходит, только когда изменился. Без сети —
 * копия, а без неё ошибка; нет файла — ничего, и копия выбрасывается. `parse` получает
 * разобранный JSON; текст, который не разобрать, — тоже ничего.
 */
export async function readThrough<T>(
  disk: FileDisk<SavedText>,
  maxAge: number,
  ask: (
    known: string | undefined,
  ) => Promise<{ sha: string; text: string | null } | null>,
  parse: (raw: unknown) => T | null,
): Promise<Read<T>> {
  const parsed = (file: SavedText | undefined): T | null => {
    if (!file) return null;
    try {
      return parse(JSON.parse(file.text));
    } catch {
      return null;
    }
  };
  const saved = await disk.read();
  if (saved && Date.now() - saved.checked < maxAge) {
    return { value: parsed(saved), confirmed: true };
  }
  let answer;
  try {
    answer = await ask(saved?.sha);
  } catch (error) {
    if (!saved) throw error;
    return { value: parsed(saved), confirmed: false };
  }
  if (!answer) {
    await disk.drop();
    return { value: null, confirmed: true };
  }
  const next = {
    sha: answer.sha,
    checked: Date.now(),
    text: answer.text ?? saved?.text ?? '',
  };
  await disk.write(next);
  return { value: parsed(next), confirmed: true };
}
