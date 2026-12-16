export interface Kv {
  get<T>(key: string, fallback: T): T;
  set(key: string, value: unknown): void;
  remove(key: string): void;
}

/**
 * JSON values under a key prefix (`kt.` on the real site, `kt-dev.` in fake mode).
 * Storage errors (private mode, quota, blocked access) are swallowed, as on the old site.
 */
export function createKv(prefix: string, storage?: Storage): Kv {
  const store = () => storage ?? globalThis.localStorage;
  return {
    get<T>(key: string, fallback: T): T {
      try {
        const raw = store().getItem(prefix + key);
        return raw == null ? fallback : (JSON.parse(raw) as T);
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        store().setItem(prefix + key, JSON.stringify(value));
      } catch {
        /* storage full or blocked: keep working from memory */
      }
    },
    remove(key) {
      try {
        store().removeItem(prefix + key);
      } catch {
        /* storage blocked */
      }
    },
  };
}
