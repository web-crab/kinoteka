import { fix } from '../domain/catalog';
import type { Changes } from '../domain/replay';
import type { Kv } from '../storage/kv';

/** Правка, которой ещё нет на GitHub, какой она лежит на диске. */
export interface Unsent {
  /** Её ключ на диске. */
  id: string;
  /** Когда сделана, в том же виде, что `updated` записи. */
  at: string;
  message: string;
  quiet: boolean;
  changes: Changes;
}

const START = 'unsent.';

/** Правка, что бы ни лежало под её ключом: непонятное — не правка. */
function read(id: string, raw: unknown): Unsent[] {
  const u = raw as Partial<Unsent> | null;
  if (typeof u?.at !== 'string' || typeof u.message !== 'string') return [];
  return [
    {
      id,
      at: u.at,
      message: u.message,
      quiet: u.quiet === true,
      changes: {
        before: fix(u.changes?.before),
        after: fix(u.changes?.after),
      },
    },
  ];
}

/**
 * Несохранённые правки на диске, общие на все вкладки. У каждой свой ключ: общий список вкладки
 * затирали бы друг у друга. Убирает правку та вкладка, что её отправила.
 */
export function createUnsent(kv: Kv) {
  // Ключ начинается со времени правки, поэтому по алфавиту они идут в порядке правок.
  const ids = () => kv.keys(START).sort();
  let last = 0;
  return {
    list: () => ids().flatMap((id) => read(id, kv.get<unknown>(id, null))),
    has: (id: string) => kv.get<unknown>(id, null) !== null,
    /** Ключ правки; null — диск её не принял: места нет или хранилище закрыто. */
    add(change: Omit<Unsent, 'id' | 'at'>): string | null {
      // Две правки за одну миллисекунду тоже лягут по порядку.
      last = Math.max(last + 1, Date.now());
      const at = new Date(last).toISOString();
      const id = `${START}${at}.${Math.random()}`;
      return kv.set(id, { at, ...change }) ? id : null;
    },
    drop(gone: readonly (string | null)[]) {
      for (const id of gone) if (id !== null) kv.remove(id);
    },
    clear() {
      for (const id of ids()) kv.remove(id);
    },
  };
}
