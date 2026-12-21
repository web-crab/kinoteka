import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeBackend } from '../backend/fake';
import fixture from '../backend/fixtures/catalog.json';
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
 * Services on the fake backend whose data repo answers when the test says: `pull` lets the
 * catalog come, `memory` the IMDb memory; with `fail` they come as «Нет связи».
 */
function setup(opts: { cfg?: Cfg; fail?: boolean } = {}) {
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
      }
    );
  };
  const services = createServices(backend, { storage, persist: false });
  // What AuthGate does once the page is drawn.
  const drawn = () => void services.catalog.refresh();
  return { services, backend, cfg, pull, memory, drawn };
}

/** Whether the promise has resolved, after everything already started has run. */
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
    const ready = watch(firstScreen(services));
    drawn();
    expect(await ready()).toBe(false);
    pull.resolve();
    expect(await ready()).toBe(false);
    memory.resolve();
    expect(await ready()).toBe(true);
  });

  it('waits for the catalog from GitHub after the memory has come', async () => {
    const { services, pull, memory, drawn } = setup();
    const ready = watch(firstScreen(services));
    drawn();
    memory.resolve();
    expect(await ready()).toBe(false);
    pull.resolve();
    expect(await ready()).toBe(true);
  });

  it('reads the memory the cards read: they have it from the first frame', async () => {
    const { services, backend, cfg, pull, memory, drawn } = setup();
    const ready = firstScreen(services);
    drawn();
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

  it('without the network shows what there is', async () => {
    const { services, pull, memory, drawn } = setup({ fail: true });
    const ready = watch(firstScreen(services));
    drawn();
    pull.resolve();
    memory.resolve();
    expect(await ready()).toBe(true);
  });

  it('a network that never answers: goes after the limit', async () => {
    vi.useFakeTimers();
    const { services, drawn } = setup();
    let done = false;
    void firstScreen(services, { limit: 8000 }).then(() => (done = true));
    drawn();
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
