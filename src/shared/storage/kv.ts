export interface Kv {
  get<T>(key: string, fallback: T): T;
  /** false — не записано: места нет или хранилище закрыто. */
  set(key: string, value: unknown): boolean;
  remove(key: string): void;
}

/**
 * Значения JSON под приставкой (`kt.` на сайте, `kt-dev.` в тестовом режиме). Ошибки
 * хранилища (приватный режим, квота, запрет) проглатываются.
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
        return true;
      } catch {
        // Места нет или хранилище закрыто: работаем из памяти.
        return false;
      }
    },
    remove(key) {
      try {
        store().removeItem(prefix + key);
      } catch {
        // Хранилище закрыто.
      }
    },
  };
}
