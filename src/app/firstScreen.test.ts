import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeBackend } from '../backend/fake';
import fixture from '../backend/fixtures/catalog.json';
import { addTag } from '../shared/domain/catalog';
import type { Cfg } from '../shared/domain/types';
import { GithubError } from '../shared/github/client';
import { memoryOptions } from '../shared/memory/queries';
import { MemoryStorage } from '../shared/storage/memory';
import { firstScreen } from './firstScreen';
import { createServices } from './services';

const signedIn: Cfg = {
  tmdb: 'fake-tmdb-key',
  gh: 'fake-gh-token',
  repo: 'fake/kinoteka-data',
};

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => (resolve = r));
  return { promise, resolve };
}

/**
 * Сервисы на тестовом бэкенде, чей репозиторий отвечает, когда скажет тест: `pull` пускает
 * каталог, `memory` — память IMDb, `news` из `opts` — новости «Ждётся»; с `fail` вместо них приходит «Нет связи». Записи он с
 * `silent` не подтверждает.
 */
function setup(
  opts: {
    cfg?: Cfg;
    fail?: boolean;
    silent?: boolean;
    news?: Promise<void>;
  } = {},
) {
  const cfg = opts.cfg ?? signedIn;
  const storage = new MemoryStorage();
  storage.setItem('kt-dev.cfg', JSON.stringify(cfg));
  storage.setItem('kt-dev.data', JSON.stringify(fixture));
  const backend = createFakeBackend({ storage, images: 'local' });
  const pull = deferred();
  const memory = deferred();
  const offline = () => new GithubError(0, 'Нет связи с GitHub');
  const github = backend.github.bind(backend);
  backend.github = (c) => {
    const client = github(c);
    return (
      client && {
        ...client,
        async pull() {
          await pull.promise;
          if (opts.fail) throw offline();
          return client.pull();
        },
        async imdb(known) {
          await memory.promise;
          if (opts.fail) throw offline();
          return client.imdb(known);
        },
        async follow(known) {
          await opts.news;
          if (opts.fail) throw offline();
          return client.follow(known);
        },
        push: opts.silent ? () => new Promise(() => {}) : client.push,
      }
    );
  };
  const services = createServices(backend, { storage, persist: false });
  // Что делает AuthGate, когда страница нарисована: сперва запрос каталога.
  const drawn = () => void services.catalog.refresh();
  return { services, backend, cfg, pull, memory, drawn };
}

/** Готово ли обещание, когда всё уже начатое отработало. */
function watch(p: Promise<void>) {
  let done = false;
  void p.then(() => (done = true));
  return async () => {
    await new Promise((r) => setTimeout(r, 0));
    return done;
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('firstScreen', () => {
  it('waits for the IMDb memory after the catalog has come', async () => {
    const { services, pull, memory, drawn } = setup();
    drawn();
    const ready = watch(firstScreen(services));
    expect(await ready()).toBe(false);
    pull.resolve();
    expect(await ready()).toBe(false);
    memory.resolve();
    expect(await ready()).toBe(true);
  });

  it('waits for the catalog from GitHub after the memory has come', async () => {
    const { services, pull, memory, drawn } = setup();
    drawn();
    const ready = watch(firstScreen(services));
    memory.resolve();
    expect(await ready()).toBe(false);
    pull.resolve();
    expect(await ready()).toBe(true);
  });

  it('a change left unsent: waits for the catalog, not for the save', async () => {
    const { services, pull, memory, drawn } = setup({ silent: true });
    services.catalog.change(addTag('movie:603', 'мой'), 'm1');
    drawn();
    const ready = watch(firstScreen(services));
    memory.resolve();
    expect(await ready()).toBe(false);
    pull.resolve();
    expect(await ready()).toBe(true);
  });

  it('reads the memory the cards read: they have it from the first frame', async () => {
    const { services, backend, cfg, pull, memory, drawn } = setup();
    drawn();
    const ready = firstScreen(services);
    pull.resolve();
    memory.resolve();
    await ready;
    const cards = memoryOptions(
      backend.github({ tmdb: '', gh: cfg.gh, repo: cfg.repo }),
      services.memoryDisk,
      cfg.repo,
    );
    expect(
      services.queryClient
        .getQueryData(cards.queryKey)
        ?.title({ media: 'movie', tmdb: 603 })?.score10,
    ).toBe(87);
  });

  it('waits for the TMDB answers of the page, but no longer than the limit', async () => {
    vi.useFakeTimers();
    const { services, pull, memory, drawn } = setup();
    const ask = (key: string, answer: Promise<void>) =>
      void services.queryClient.prefetchQuery({
        queryKey: ['tmdb', key],
        queryFn: () => answer.then(() => key),
      });
    const film = deferred();
    drawn();
    ask('film', film.promise);
    let done = false;
    void firstScreen(services, { limit: 8000 }).then(() => (done = true));
    pull.resolve();
    memory.resolve();
    await vi.advanceTimersByTimeAsync(7000);
    expect(done).toBe(false);
    film.resolve();
    await vi.advanceTimersByTimeAsync(100);
    expect(done).toBe(true);

    done = false;
    ask('silent', new Promise(() => {}));
    void firstScreen(services, { limit: 8000 }).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(7999);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
  });

  it('waits for follow.json, asked before the page is drawn', async () => {
    const news = deferred();
    const { services, pull, memory, drawn } = setup({ news: news.promise });
    const ready = watch(firstScreen(services));
    drawn();
    pull.resolve();
    memory.resolve();
    expect(await ready()).toBe(false);
    news.resolve();
    await vi.waitFor(async () => expect(await ready()).toBe(true));
  });

  it('without the network shows what there is', async () => {
    const { services, pull, memory, drawn } = setup({ fail: true });
    await services.followDisk.write({ sha: 's', checked: 0, text: '{}' });
    drawn();
    const ready = watch(firstScreen(services));
    pull.resolve();
    memory.resolve();
    expect(await ready()).toBe(true);
  });

  it('a network that never answers: goes after the limit', async () => {
    vi.useFakeTimers();
    const { services, drawn } = setup();
    let done = false;
    drawn();
    void firstScreen(services, { limit: 8000 }).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(7999);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
  });

  it('signed out: no catalog and no memory to wait for', async () => {
    const { services } = setup({ cfg: { tmdb: '', gh: '', repo: '' } });
    const ready = watch(firstScreen(services));
    expect(await ready()).toBe(true);
  });
});
