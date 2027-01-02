import { fix, keepSame } from '../domain/catalog';
import type { Catalog, Recipe } from '../domain/types';
import { changesOf, replay, same } from '../domain/replay';
import { GithubError, type GithubClient } from '../github/client';
import { isRefusal } from '../keys';
import type { Kv } from '../storage/kv';
import { createStore } from '../store/store';
import { createUnsent } from './unsent';

export interface CatalogState {
  catalog: Catalog;
  /** Правки, которые не сохранились: на экране есть, на GitHub нет, пока их не отправит `retry`. */
  unsaved: number;
  /** Чьи записи были в каталоге, когда он первый раз пришёл с GitHub; нет — ещё не пришёл. */
  firstIds?: ReadonlySet<string>;
  /** GitHub не пускает с этим ключом: держится, пока не впустит или ключ не сменят. */
  refused?: true;
}

export interface CatalogStore {
  get(): CatalogState;
  subscribe(listener: () => void): () => void;
  /**
   * `quiet`: правка, которую пользователь сохранять не просил (новость увидели), молчит, когда
   * сохранение не удалось: её просто нет.
   */
  change(recipe: Recipe, message: string, opts?: { quiet?: boolean }): void;
  refresh(): Promise<void>;
  /**
   * Отправляет несохранённые правки ещё раз, по порядку; готово, когда очередь пуста. До ответа
   * они всё ещё `unsaved`.
   */
  retry(): Promise<void>;
  /** null — вышли: каталог живёт и на экране входа, но GitHub там не спрашивает. */
  setRemote(remote: GithubClient | null): void;
  /** Пустой каталог, на диске тоже. */
  reset(): void;
  /** Сохранения ждут или идут. */
  busy(): boolean;
  /** Готово, когда очередь пуста. */
  idle(): Promise<void>;
}

interface Pending {
  /** Её ключ на диске (`createUnsent`); null — диск её не принял. */
  id: string | null;
  recipe: Recipe;
  message: string;
  /** Пользователь о ней не просил: неудачное сохранение молча её выбрасывает. */
  quiet: boolean;
  /**
   * Куда идёт и в какую эпоху отправлена: повтор берёт нынешние. null — застряла и ждёт `retry`:
   * не сохранилась она или та, что перед ней, либо её только что взяли с диска.
   */
  client: GithubClient | null;
  started: number;
}

const ATTEMPTS = 4;

/** Слова о сбое говорят, что делать, а не что сломалось: коды видны в запросах браузера. */
const notPulled = (e: unknown) =>
  e instanceof GithubError && e.status === 0
    ? 'Интернет пропал'
    : 'Кинотека задерживается. Попробуйте чуть позже';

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
  // Каждая правка лежит и на диске, пока GitHub её не примет: сайт, закрытый раньше ответа,
  // дошлёт её, когда его откроют снова.
  const unsent = createUnsent(kv);
  const savedSha = kv.get<unknown>('sha', null);
  const store = createStore<CatalogState>({
    catalog: fix(kv.get<unknown>('data', {})),
    unsaved: 0,
  });
  // Последняя копия с GitHub, на ней лежат несохранённые правки. `baseSha` — sha ровно этого
  // файла; null — какого, неизвестно, и его берут заново.
  let base: Catalog = store.get().catalog;
  // Какая `base` лежит на диске: пишут его, только когда она сменилась.
  let kept = base;
  let baseSha = typeof savedSha === 'string' ? savedSha : null;
  let firstIds: ReadonlySet<string> | undefined;
  let refused: true | undefined;
  let remote: GithubClient | null = null;
  // По порядку; если есть застрявшие, то застряли все.
  let pending: Pending[] = [];
  let draining = false;
  // Растёт в reset() и setRemote(): ответы прежних запросов не нужны.
  let epoch = 0;
  let queue: Promise<void> = Promise.resolve();

  const withPending = (from: Catalog) => {
    const c = structuredClone(from);
    for (const p of pending) p.recipe(c);
    return c;
  };
  const stalled = () => pending.filter((p) => !p.client);
  const saving = () => pending.some((p) => p.client);
  const commit = (catalog: Catalog, unsaved = stalled().length) => {
    // Правки лежат на диске отдельно (`unsent`), каталог там — без них.
    if (base !== kept && kv.set('data', base)) {
      kept = base;
      kv.set('sha', baseSha);
    }
    store.set((s) => {
      const next = keepSame(s.catalog, catalog);
      return next === s.catalog &&
        unsaved === s.unsaved &&
        firstIds === s.firstIds &&
        refused === s.refused
        ? s
        : { catalog: next, unsaved, firstIds, refused };
    });
  };
  /** Свежая копия с GitHub: поверх неё лягут несохранённые правки. */
  const took = (pulled: { catalog: Catalog; sha: string | null }) => {
    base = pulled.catalog;
    baseSha = pulled.sha;
    firstIds ??= new Set(base.items.map((i) => i.id));
    // Прочесть дали, а правки лежат: бывает и ключ только на чтение.
    if (!stalled().length) refused = undefined;
  };
  const enqueue = (job: () => Promise<void>) => {
    const run = queue.then(job);
    queue = run.catch(() => {});
    return run;
  };
  /** Правки сохранены или больше не нужны: их нет ни здесь, ни на диске. */
  const drop = (gone: readonly Pending[]) => {
    pending = pending.filter((p) => !gone.includes(p));
    unsent.drop(gone.map((p) => p.id));
  };
  /** Берёт с диска правки, которых здесь нет: прошлого открытия сайта или соседней вкладки. */
  const adopt = () => {
    const found = unsent
      .list()
      .filter((u) => !pending.some((p) => p.id === u.id));
    if (!found.length) return false;
    pending = [
      ...pending,
      ...found.map(({ changes, at, ...u }) => ({
        ...u,
        recipe: replay(changes, at),
        client: null,
        started: epoch,
      })),
    ];
    commit(withPending(base));
    return true;
  };

  /** Свежая копия с GitHub; `quiet` — о сбое уже сказали. */
  async function pull(quiet = false) {
    const client = remote;
    if (!client) return;
    const started = epoch;
    try {
      const pulled = await client.pull(baseSha);
      if (started !== epoch) return;
      // null — файл тот же, и это `base`: ни записи на диск, ни новой отрисовки списков.
      took(pulled ?? { catalog: base, sha: baseSha });
      commit(withPending(base));
    } catch (e) {
      if (started !== epoch) return;
      if (isRefusal(e)) {
        refused = true;
        commit(store.get().catalog);
      } else if (!quiet) notify(notPulled(e));
    }
  }

  /** Сколько ещё не дошло из тех, что шлют повторно: до ответа они не сохранены. */
  const left = () => Math.min(store.get().unsaved, pending.length);

  async function save(entry: Pending, client: GithubClient) {
    const { started } = entry;
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      // Правка ложится только на сам файл, а не на копию устройства, даже с тем же sha.
      const pulled = (await client.pull())!;
      if (started === epoch) {
        took(pulled);
        // При открытии каталог нужен на экране сразу, а не после отправки: его ждёт загрузка.
        if (!store.get().firstIds) commit(withPending(base), left());
      }
      const fresh = structuredClone(pulled.catalog);
      // На диске её больше нет — отправила другая вкладка, и поверх уже могла лечь правка новее.
      // После выхода диск пуст, но эта всё ещё в пути: её досылают.
      const sent =
        started === epoch && entry.id !== null && !unsent.has(entry.id);
      if (!sent) entry.recipe(fresh);
      try {
        // Ничего не меняет — на GitHub она уже есть: сайт закрыли раньше, чем пришёл ответ.
        const { sha } = same(fresh, pulled.catalog)
          ? pulled
          : await client.push(fresh, pulled.sha, entry.message);
        drop([entry]);
        if (started === epoch) {
          base = fresh;
          baseSha = sha;
          commit(withPending(base), left());
        }
        return;
      } catch (e) {
        const conflict =
          e instanceof GithubError && (e.status === 409 || e.status === 422);
        if (!conflict) throw e;
      }
    }
    throw new Error(`${ATTEMPTS} conflicts in a row`);
  }

  /** Сохраняет правки по одной, старые первыми, пока не кончатся или одна не сорвётся. */
  async function drain() {
    for (;;) {
      const entry = pending[0];
      if (!entry?.client) break;
      try {
        await save(entry, entry.client);
      } catch (e) {
        if (entry.quiet) {
          drop([entry]);
          if (entry.started === epoch) commit(withPending(base));
          continue;
        }
        // Тем временем вышли: хранить нечего.
        const kept = pending.includes(entry);
        if (entry.started === epoch && isRefusal(e)) refused = true;
        for (const p of pending) p.client = null;
        draining = false;
        if (entry.started === epoch) commit(withPending(base));
        else store.set((s) => ({ ...s, unsaved: stalled().length }));
        if (!kept) return;
        // Что сейчас на GitHub — под несохранённые правки; без сети спрашивать незачем.
        if (!(e instanceof GithubError && e.status === 0)) await pull(true);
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
      if (p.client) continue;
      p.client = client;
      p.started = epoch;
    }
  };

  const retry = () => {
    const client = remote;
    if (client && stalled().length) {
      revive(client);
      send();
    }
    return idle();
  };

  /** То же без нажатия: пока не сорвалось снова, говорить не о чем. */
  const resend = () => {
    void retry();
    commit(store.get().catalog);
  };

  async function idle() {
    let current: Promise<void>;
    do {
      current = queue;
      await current;
    } while (current !== queue);
  }

  // Несохранённое в прошлый раз — на экране с первого кадра; отправит его setRemote().
  adopt();

  return {
    get: store.get,
    subscribe: store.subscribe,

    change(recipe, message, { quiet = false } = {}) {
      const client = remote;
      // Без ключей каталога на экране нет, и править нечего (`AuthGate`).
      if (!client) return;
      const before = store.get().catalog;
      const catalog = structuredClone(before);
      recipe(catalog);
      // Новая правка забирает с собой несохранённые, они идут перед ней.
      revive(client);
      const id = unsent.add({
        message,
        quiet,
        changes: changesOf(before, catalog),
      });
      pending = [
        ...pending,
        { id, recipe, message, quiet, client, started: epoch },
      ];
      commit(catalog);
      send();
    },

    refresh() {
      // Соседнюю вкладку могли закрыть раньше, чем ответил GitHub: её правки дошлёт эта.
      if (remote && adopt()) resend();
      return enqueue(() => pull());
    },

    retry,

    setRemote(next) {
      remote = next;
      epoch++;
      // Пустит ли новый ключ, ещё неизвестно.
      refused = undefined;
      resend();
    },

    reset() {
      epoch++;
      pending = [];
      unsent.clear();
      base = fix({});
      baseSha = null;
      firstIds = undefined;
      refused = undefined;
      commit(base);
    },

    busy: saving,

    idle,
  };
}
