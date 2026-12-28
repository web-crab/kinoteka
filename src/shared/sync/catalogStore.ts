import { fix, keepSame } from '../domain/catalog';
import type { Catalog, Recipe } from '../domain/types';
import { GithubError, type GithubClient } from '../github/client';
import type { Kv } from '../storage/kv';
import { createStore } from '../store/store';

export interface CatalogState {
  catalog: Catalog;
  sha: string | null;
  /** Правки, которые не сохранились: на экране есть, на GitHub нет, пока их не отправит `retry`. */
  unsaved: number;
}

export interface CatalogStore {
  get(): CatalogState;
  subscribe(listener: () => void): () => void;
  /**
   * `quiet`: правка, которую пользователь сохранять не просил (запрос поиска), молчит, когда
   * сохранять некуда и когда сохранение не удалось: её просто нет.
   */
  change(recipe: Recipe, message: string, opts?: { quiet?: boolean }): void;
  /** Спрашивает каталог; пока ответа нет, второй раз не спрашивает. */
  refresh(): Promise<void>;
  /** Отправляет несохранённые правки ещё раз, по порядку. */
  retry(): void;
  setRemote(remote: GithubClient | null): void;
  /** Пустой каталог, sha = null, на диске тоже. */
  reset(): void;
  /** Сохранения ждут или идут. */
  busy(): boolean;
  /** Готово, когда очередь пуста. */
  idle(): Promise<void>;
}

interface Pending {
  recipe: Recipe;
  message: string;
  /** Пользователь о ней не просил: неудачное сохранение молча её выбрасывает. */
  quiet: boolean;
  /** Куда идёт и в какую эпоху отправлена: повтор берёт нынешние. */
  client: GithubClient;
  started: number;
  /** Не сохранилась она или одна из тех, что перед ней: ждёт `retry`. */
  stalled: boolean;
}

const LOCAL_ONLY =
  'Сохранено только на этом устройстве — добавьте токен GitHub в настройках';
const GAVE_UP = 'Не удалось сохранить, попробуйте ещё раз';
const ATTEMPTS = 4;

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * Каталог на экране — последняя копия с GitHub, поверх неё правки, которые ещё не сохранены.
 * Сохранения идут по одному, в порядке правок: каждое берёт свежую копию, повторяет на ней
 * свой рецепт и отправляет с её sha. Не сохранилась — остаётся на экране, и те, что за ней,
 * ждут вместе с ней (`unsaved`): отправленную раньше позднюю правку затёр бы повтор ранней.
 */
export function createCatalogStore(opts: {
  kv: Kv;
  notify: (text: string) => void;
}): CatalogStore {
  const { kv, notify } = opts;
  const savedSha = kv.get<unknown>('sha', null);
  const store = createStore<CatalogState>({
    catalog: fix(kv.get<unknown>('data', {})),
    sha: typeof savedSha === 'string' ? savedSha : null,
    unsaved: 0,
  });
  // Последняя копия с GitHub, на ней лежат несохранённые правки. `baseSha` — sha ровно этого
  // файла; null — в копии есть то, чего на GitHub может не быть, и её берут заново.
  let base: Catalog = store.get().catalog;
  let baseSha = store.get().sha;
  let remote: GithubClient | null = null;
  // По порядку; если есть застрявшие, то застряли все.
  let pending: Pending[] = [];
  let draining = false;
  // Растёт в reset() и setRemote(): ответы прежних запросов не нужны.
  let epoch = 0;
  let queue: Promise<void> = Promise.resolve();
  // Запрос каталога, который уже стоит в очереди или идёт.
  let refreshing: Promise<void> | null = null;

  const withPending = (from: Catalog) => {
    const c = structuredClone(from);
    for (const p of pending) p.recipe(c);
    return c;
  };
  const stalled = () => pending.filter((p) => p.stalled);
  const saving = () => pending.some((p) => !p.stalled);
  const commit = (catalog: Catalog, sha: string | null) => {
    const unsaved = stalled().length;
    // Правку, которая может не сохраниться, диск не хранит: после перезагрузки отправить её
    // нечем, а выглядела бы она сохранённой.
    const written = kv.set('data', unsaved ? base : catalog);
    // sha на диске — только у копии, которая и есть этот файл. Правка ещё в пути или место
    // кончилось — после перезагрузки каталог надо взять заново.
    kv.set('sha', written && !saving() ? sha : null);
    store.set((s) => {
      const same = keepSame(s.catalog, catalog);
      return same === s.catalog && sha === s.sha && unsaved === s.unsaved
        ? s
        : { ...s, catalog: same, sha, unsaved };
    });
  };
  const enqueue = (job: () => Promise<void>) => {
    const run = queue.then(job);
    queue = run.catch(() => {});
    return run;
  };

  async function pull() {
    const client = remote;
    if (!client) return;
    const started = epoch;
    try {
      const pulled = await client.pull(baseSha);
      // Файл тот же — на экране уже он: ни записи на диск, ни новой отрисовки списков.
      if (!pulled || started !== epoch) return;
      const { catalog, sha } = pulled;
      base = catalog;
      baseSha = sha;
      commit(withPending(catalog), sha);
    } catch (e) {
      notify(errorText(e));
    }
  }

  async function save(entry: Pending) {
    const { client, started } = entry;
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      // Правка ложится только на сам файл, а не на копию устройства, даже с тем же sha.
      const pulled = (await client.pull())!;
      if (started === epoch) {
        base = pulled.catalog;
        baseSha = pulled.sha;
      }
      const fresh = structuredClone(pulled.catalog);
      entry.recipe(fresh);
      try {
        const { sha } = await client.push(fresh, pulled.sha, entry.message);
        pending = pending.filter((p) => p !== entry);
        if (started === epoch) {
          base = fresh;
          baseSha = sha;
          commit(withPending(fresh), sha);
        }
        return;
      } catch (e) {
        const conflict =
          e instanceof GithubError && (e.status === 409 || e.status === 422);
        if (!conflict) throw e;
      }
    }
    throw new Error(GAVE_UP);
  }

  /** Сохраняет правки по одной, старые первыми, пока не кончатся или одна не сорвётся. */
  async function drain() {
    for (;;) {
      const entry = pending[0];
      if (!entry || entry.stalled) break;
      try {
        await save(entry);
      } catch (e) {
        if (entry.quiet) {
          pending = pending.filter((p) => p !== entry);
          if (entry.started === epoch) commit(withPending(base), baseSha);
          continue;
        }
        // Тем временем её выбросил reset: хранить нечего.
        const kept = pending.includes(entry);
        for (const p of pending) p.stalled = true;
        draining = false;
        if (entry.started === epoch) commit(withPending(base), baseSha);
        else store.set((s) => ({ ...s, unsaved: stalled().length }));
        if (!kept) return;
        notify(errorText(e));
        // Что сейчас на GitHub — под несохранённые правки; без сети спрашивать незачем.
        if (!(e instanceof GithubError && e.status === 0)) await pull();
        return;
      }
    }
    draining = false;
  }

  const send = () => {
    if (draining) return;
    draining = true;
    void enqueue(drain);
  };

  /** Застрявшие правки идут снова, в нынешний репозиторий. */
  const revive = (client: GithubClient) => {
    for (const p of pending) {
      if (!p.stalled) continue;
      p.stalled = false;
      p.client = client;
      p.started = epoch;
    }
  };

  return {
    get: store.get,
    subscribe: store.subscribe,

    change(recipe, message, { quiet = false } = {}) {
      const catalog = structuredClone(store.get().catalog);
      recipe(catalog);
      const client = remote;
      if (!client) {
        // На GitHub этой правки нет: появится токен — файл прочтут заново.
        baseSha = null;
        commit(catalog, null);
        if (!quiet) notify(LOCAL_ONLY);
        return;
      }
      // Новая правка забирает с собой несохранённые, они идут перед ней.
      revive(client);
      pending = [
        ...pending,
        { recipe, message, quiet, client, started: epoch, stalled: false },
      ];
      commit(catalog, store.get().sha);
      send();
    },

    refresh() {
      if (!refreshing) {
        const asked = enqueue(pull).finally(() => {
          if (refreshing === asked) refreshing = null;
        });
        refreshing = asked;
      }
      return refreshing;
    },

    retry() {
      const client = remote;
      if (!client || !stalled().length) return;
      revive(client);
      commit(store.get().catalog, store.get().sha);
      send();
    },

    setRemote(next) {
      remote = next;
      epoch++;
      refreshing = null;
      // Без GitHub несохранённые правки остаются только на устройстве, как любая тогда.
      if (!next && stalled().length) {
        pending = pending.filter((p) => !p.stalled);
        baseSha = null;
        commit(store.get().catalog, null);
      }
    },

    reset() {
      epoch++;
      pending = [];
      base = fix({});
      baseSha = null;
      commit(fix({}), null);
    },

    busy: saving,

    async idle() {
      let current: Promise<void>;
      do {
        current = queue;
        await current;
      } while (current !== queue);
    },
  };
}
