import { describe, expect, it } from 'vitest';
import { unseal } from '../shared/crypto/seal';
import { setFollow } from '../shared/domain/catalog';
import type { Cfg, Item } from '../shared/domain/types';
import { readFollow } from '../shared/follow/job';
import { waiting } from '../shared/follow/rule';
import { readMemory } from '../shared/memory/memory';
import { MemoryStorage } from '../shared/storage/memory';
import { createFakeBackend, FAKE_PASSWORD, seedFakeRemote } from './fake';
import { devDetails } from './fakeFollow';
import devFollow from './fixtures/dev/follow.json';

const cfg: Cfg = {
  tmdb: 'fake-tmdb-key',
  gh: 'fake-gh-token',
  repo: 'fake/kinoteka-data',
  omdb: 'fake-omdb-key',
};
const fresh = () =>
  createFakeBackend({ storage: new MemoryStorage(), images: 'local' });

describe('fake GitHub', () => {
  it('keeps data across instances on the same storage', async () => {
    const storage = new MemoryStorage();
    const gh = createFakeBackend({ storage, images: 'local' }).github(cfg)!;
    const first = await gh.pull();
    expect(first.sha).toBe('fake-1');
    expect(first.catalog.items).toHaveLength(9);
    first.catalog.tags.push('новый');
    await expect(gh.push(first.catalog, 'fake-1', '+#новый')).resolves.toEqual({
      sha: 'fake-2',
    });
    const again = createFakeBackend({ storage, images: 'local' });
    const second = await again.github(cfg)!.pull();
    expect(second.sha).toBe('fake-2');
    expect(second.catalog.tags).toContain('новый');
    expect(again.remote.log()).toEqual(['+#новый']);
    expect(again.remote.catalog().tags).toContain('новый');
  });

  it('push with a stale sha fails with 409', async () => {
    const gh = fresh().github(cfg)!;
    const { catalog } = await gh.pull();
    await gh.push(catalog, 'fake-1', 'first');
    await expect(gh.push(catalog, 'fake-1', 'second')).rejects.toMatchObject({
      status: 409,
    });
  });

  it('failNext makes the next call fail with that status', async () => {
    const backend = fresh();
    const gh = backend.github(cfg)!;
    backend.remote.failNext(401);
    await expect(gh.pull()).rejects.toMatchObject({
      status: 401,
      message: 'GitHub не принял токен',
    });
    await expect(gh.pull()).resolves.toMatchObject({ sha: 'fake-1' });
    backend.remote.failNext(500);
    await expect(
      gh.push({ items: [], tags: [] }, 'fake-1', 'x'),
    ).rejects.toMatchObject({ status: 500, message: 'GitHub: ошибка 500' });
  });

  it('starts from a seeded catalog', async () => {
    const storage = new MemoryStorage();
    seedFakeRemote(storage, { items: [], tags: ['один'] });
    const { catalog, sha } = await createFakeBackend({ storage })
      .github(cfg)!
      .pull();
    expect(catalog).toEqual({ items: [], tags: ['один'] });
    expect(sha).toBe('fake-1');
  });
});

describe('big catalog (dev server)', () => {
  const big = (storage = new MemoryStorage()) =>
    createFakeBackend({ storage, images: 'local', catalog: 'big' });

  it('fills every list: twenty liked, the test titles among them', async () => {
    const { catalog } = await big().github(cfg)!.pull();
    const count = (status: string) =>
      catalog.items.filter((i) => i.status === status).length;
    expect(count('liked')).toBe(20);
    expect(count('later')).toBeGreaterThanOrEqual(12);
    for (const status of ['watched', 'dropped'])
      expect(count(status)).toBeGreaterThanOrEqual(3);
    expect(new Set(catalog.items.map((i) => i.id)).size).toBe(
      catalog.items.length,
    );
    expect(catalog.items.map((i) => i.id)).toContain('movie:603');
  });

  it('every title but a video is in the memory: a score and the facts', async () => {
    const backend = big();
    const { catalog } = await backend.github(cfg)!.pull();
    const memory = readMemory(
      JSON.parse((await backend.github(cfg)!.imdb())!.text!),
    )!;
    for (const item of catalog.items) {
      if (item.id === 'movie:55931') continue; // «Аниматрица»: на IMDb это видео
      if (item.tmdb >= 900_000) continue; // выдуманные для «Ждётся»: на IMDb их нет
      expect(memory.title(item)?.score10, item.title).toEqual(
        expect.any(Number),
      );
      expect(memory.title(item)?.genres.length, item.title).toBeGreaterThan(0);
    }
  });

  it('shows every state of «Ждётся», whatever today is', async () => {
    const gh = big().github(cfg)!;
    const { catalog } = await gh.pull();
    const { titles } = readFollow(JSON.parse((await gh.follow())!.text!))!;
    const list = new Map(
      waiting(catalog.items, titles).map((w) => [w.item.id, w]),
    );
    const of = (id: string) => list.get(id);

    // Вышло: серия, сезон, дождавшийся фильм.
    expect(of('tv:70523')).toMatchObject({
      fresh: true,
      news: { now: { kind: 'episode' } },
    });
    expect(of('tv:1429')).toMatchObject({
      fresh: true,
      news: { now: { kind: 'season' } },
    });
    expect(of('movie:900003')).toMatchObject({
      fresh: true,
      news: { now: { kind: 'digital' }, waited: true },
    });
    // Впереди с датой и без неё.
    expect(of('tv:94605')).toMatchObject({
      fresh: false,
      news: { next: { kind: 'episode' } },
    });
    expect(of('tv:60625')).toMatchObject({
      fresh: false,
      news: { later: { kind: 'season' } },
    });
    expect(of('movie:900001')).toMatchObject({
      news: { next: { kind: 'cinema' }, unreleased: true },
    });
    expect(of('movie:900002')).toMatchObject({
      news: { later: { kind: 'film' }, unreleased: true },
    });
    // «Напотом» — только своим словом.
    expect(of('tv:100088')?.item).toMatchObject({
      status: 'later',
      follow: true,
    });
    // Закрытому нечего сказать, выключенный не спрашивают.
    expect(of('tv:87108')).toBeUndefined();
    expect(of('tv:46648')).toBeUndefined();
    expect(catalog.items.find((i) => i.id === 'tv:46648')).toMatchObject({
      status: 'liked',
      follow: false,
    });
  });

  it('the tests keep the small memory', async () => {
    const memory = readMemory(
      JSON.parse((await fresh().github(cfg)!.imdb())!.text!),
    )!;
    expect(memory.title({ media: 'movie', tmdb: 278 })).toBeNull();
  });

  it('replaces a saved state of the small catalog, keeps its own edits', async () => {
    const storage = new MemoryStorage();
    const old = await createFakeBackend({ storage }).github(cfg)!.pull();
    await createFakeBackend({ storage })
      .github(cfg)!
      .push(old.catalog, old.sha, 'small edit');

    const gh = big(storage).github(cfg)!;
    const first = await gh.pull();
    expect(first.catalog.items.length).toBeGreaterThan(40);
    first.catalog.tags.push('новый');
    const { sha } = await gh.push(first.catalog, first.sha, '+#новый');

    const again = await big(storage).github(cfg)!.pull();
    expect(again.sha).toBe(sha);
    expect(again.catalog.tags).toContain('новый');
  });
});

describe('fake memory', () => {
  it('the data repo holds the memory: scores, Oscars, the four tops', async () => {
    const gh = fresh().github(cfg)!;
    const got = (await gh.imdb())!;
    const memory = readMemory(JSON.parse(got.text!))!;
    expect(memory.title({ media: 'movie', tmdb: 603 })).toMatchObject({
      score10: 87,
      genres: ['Action', 'Sci-Fi'],
      runtime: 136,
    });
    expect(memory.title({ media: 'tv', tmdb: 94605 })).toMatchObject({
      ended: 2024,
      seasons: 2,
      episodes: 18,
      imdb: 11126994,
    });
    // «Аниматрица» на IMDb — видео, а такие фильмы память не держит.
    expect(memory.title({ media: 'movie', tmdb: 55931 })).toBeNull();
    expect(memory.awards({ media: 'movie', tmdb: 13 })).toMatchObject([
      { name: 'oscar', won: true, count: 6 },
    ]);
    expect(memory.awards({ media: 'tv', tmdb: 1399 })).toEqual([]);
    expect(memory.tops.film).toHaveLength(250);
    expect(memory.tops.film[117]).toMatchObject({ id: 'movie:603' });
    expect(memory.tops.cartoon[10]).toMatchObject({ id: 'movie:129' });
    expect(memory.tops.series[28]).toMatchObject({ id: 'tv:1399' });
    expect(memory.tops.animseries[2]).toMatchObject({ id: 'tv:94605' });
    // «Всё» в фейке: четыре топа по очереди, по месту от каждого.
    expect(memory.tops.all).toHaveLength(250);
    expect(memory.tops.all[11]).toMatchObject({ id: 'tv:94605' });
    expect(memory.tops.all[42]).toMatchObject({ id: 'movie:129' });
    expect(memory.tops.all.map((i) => i.id)).not.toContain('movie:603');
    expect(memory.tops.animseries[0]).toMatchObject({
      title: 'Мультсериал № 1',
      poster: '',
    });
    await expect(gh.imdb(got.sha)).resolves.toEqual({
      sha: got.sha,
      text: null,
    });
  });

  it('a test can take the memory away', async () => {
    const backend = fresh();
    backend.remote.setMemory(null);
    await expect(backend.github(cfg)!.imdb()).resolves.toBeNull();
  });
});

describe('fake follow.json', () => {
  it('is built from the current catalog: a followed film with a date ahead is there', async () => {
    const gh = fresh().github(cfg)!;
    const titles = async () =>
      readFollow(JSON.parse((await gh.follow())!.text!))!.titles;
    expect(await titles()).not.toHaveProperty('movie:900001');

    const { catalog, sha } = await gh.pull();
    setFollow(
      { id: 'movie:900001', tmdb: 900001, media: 'movie' } as Item,
      true,
      'film',
      new Date().toISOString(),
    )(catalog);
    await gh.push(catalog, sha, 'follow');

    expect((await titles())['movie:900001']).toMatchObject({
      next: { kind: 'cinema' },
      unreleased: true,
    });
  });

  it('every season of the dev series has its episodes', () => {
    const series = Object.keys(devFollow).filter((id) => id.startsWith('tv:'));
    expect(series.length).toBeGreaterThan(0);
    for (const id of series) {
      for (const season of devDetails(id, '2026-12-25')!.seasons ?? []) {
        expect(season.episode_count, id).toBeGreaterThan(0);
      }
    }
  });

  it('gives only the sha for the one already known', async () => {
    const gh = fresh().github(cfg)!;
    const { sha } = (await gh.follow())!;
    await expect(gh.follow(sha)).resolves.toEqual({ sha, text: null });
  });
});

describe('fake backend', () => {
  it('gives no GitHub client without a token and no TMDB client without a key', () => {
    const backend = fresh();
    expect(backend.github({ ...cfg, gh: '' })).toBeNull();
    expect(backend.tmdb({ ...cfg, tmdb: '' })).toBeNull();
    expect(backend).toMatchObject({
      mode: 'fake',
      kvPrefix: 'kt-dev.',
      testPassword: FAKE_PASSWORD,
    });
  });

  it('search matches ё/е, case and original titles', async () => {
    const tmdb = fresh().tmdb(cfg)!;
    const ids = async (q: string) =>
      (await tmdb.search(q)).results.map((r) => r.id);
    expect(await ids('ИГРА ПРЁСТОЛОВ')).toEqual([1399]);
    expect(await ids('matrix')).toEqual([603, 604, 55931]);
  });

  it('search by a year: the films and series of that year only; pages of five', async () => {
    const tmdb = fresh().tmdb(cfg)!;
    const dune = await tmdb.search('дюна', { year: 1984 });
    expect(dune.results.map((r) => r.id)).toEqual([841]);
    expect((await tmdb.search('ри', { year: 2003 })).results).toHaveLength(2);
    const first = await tmdb.search('дюн');
    const second = await tmdb.search('дюн', { page: 2 });
    expect(first).toMatchObject({ page: 1, total_pages: 2 });
    expect(first.results).toHaveLength(5);
    expect(second.results.map((r) => r.id)).toEqual([2581, 2582]);
  });

  it('details and person come from fixtures; an unknown id rejects «TMDB: ошибка 404»', async () => {
    const tmdb = fresh().tmdb(cfg)!;
    await expect(tmdb.details('movie', 603)).resolves.toMatchObject({
      title: 'Матрица',
    });
    await expect(tmdb.person(9340)).resolves.toMatchObject({
      name: 'Лана Вачовски',
    });
    await expect(tmdb.details('tv', 603)).rejects.toMatchObject({
      status: 404,
      message: 'TMDB: ошибка 404',
    });
    await expect(tmdb.person(1)).rejects.toMatchObject({ status: 404 });
  });

  it('serves the Matrix collection and Laurence Fishburne; an unknown collection is 404', async () => {
    const tmdb = fresh().tmdb(cfg)!;
    const collection = await tmdb.collection(2344);
    expect(collection.parts?.map((p) => p.id).sort((a, b) => a - b)).toEqual([
      603, 604, 605, 624860,
    ]);
    await expect(tmdb.person(2975)).resolves.toMatchObject({
      name: 'Лоренс Фишбёрн',
      external_ids: { imdb_id: 'nm0000401' },
    });
    await expect(tmdb.seasonWindow(1399, 1)).resolves.toMatchObject({
      season_number: 1,
    });
    await expect(tmdb.seasonWindow(1399, 9)).rejects.toMatchObject({
      status: 404,
    });
    await expect(tmdb.collection(1)).rejects.toMatchObject({ status: 404 });
  });

  it('accessBox opens with FAKE_PASSWORD', async () => {
    const box = await fresh().accessBox();
    expect(await unseal(FAKE_PASSWORD, box!)).toEqual(cfg);
  });

  it('OMDb answers from fixtures; an unknown id is «Incorrect IMDb ID.»; no key, no client', async () => {
    const backend = fresh();
    expect(backend.omdb({ ...cfg, omdb: '' })).toBeNull();
    const omdb = backend.omdb(cfg)!;
    await expect(omdb.title('tt0133093')).resolves.toMatchObject({
      Response: 'True',
      imdbRating: '8.7',
      Awards: 'Won 4 Oscars. 42 wins & 52 nominations total',
    });
    await expect(omdb.title('tt0944947')).resolves.toMatchObject({
      Awards: 'Won 59 Primetime Emmys. 396 wins & 656 nominations total',
    });
    await expect(omdb.title('tt0234215')).resolves.toEqual({
      Response: 'False',
      Error: 'Incorrect IMDb ID.',
    });
  });

  it('serves posters from the CDN or a local placeholder', () => {
    expect(
      createFakeBackend({ images: 'local' }).imageUrl('/x.jpg', 'w342'),
    ).toBe('/kinoteka/placeholder-poster.svg');
    expect(
      createFakeBackend({ images: 'cdn' }).imageUrl('/x.jpg', 'w342'),
    ).toBe('https://image.tmdb.org/t/p/w342/x.jpg');
  });

  it('blocks the real APIs as soon as it is created', async () => {
    fresh();
    await expect(fetch('https://api.github.com/')).rejects.toThrow(
      'api.github.com',
    );
  });
});
