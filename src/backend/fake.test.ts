import { describe, expect, it } from 'vitest';
import { unseal } from '../shared/crypto/seal';
import type { Cfg } from '../shared/domain/types';
import { readMemory } from '../shared/memory/memory';
import { MemoryStorage } from '../shared/storage/memory';
import { createFakeBackend, FAKE_PASSWORD, seedFakeRemote } from './fake';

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

describe('fake memory', () => {
  it('the data repo holds the memory: scores, Oscars, the four tops', async () => {
    const gh = fresh().github(cfg)!;
    const got = (await gh.imdb())!;
    const memory = readMemory(JSON.parse(got.text!))!;
    expect(memory.rating({ media: 'movie', tmdb: 603 })).toBe(8.7);
    expect(memory.rating({ media: 'movie', tmdb: 55931 })).toBeNull();
    expect(memory.oscar({ media: 'movie', tmdb: 13 })).toMatchObject({
      won: true,
      count: 6,
    });
    expect(memory.oscar({ media: 'tv', tmdb: 1399 })).toBeNull();
    expect(memory.tops.film).toHaveLength(250);
    expect(memory.tops.film[117]).toMatchObject({ id: 'movie:603' });
    expect(memory.tops.cartoon[10]).toMatchObject({ id: 'movie:129' });
    expect(memory.tops.series[28]).toMatchObject({ id: 'tv:1399' });
    expect(memory.tops.animseries[2]).toMatchObject({ id: 'tv:94605' });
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
    await expect(tmdb.collection(1)).rejects.toMatchObject({ status: 404 });
  });

  it('brief gives country, series state and dates', async () => {
    const tmdb = fresh().tmdb(cfg)!;
    await expect(tmdb.brief('movie', 129)).resolves.toMatchObject({
      origin_country: ['JP'],
    });
    await expect(tmdb.brief('tv', 1399)).resolves.toMatchObject({
      origin_country: ['US'],
      status: 'Ended',
      first_air_date: '2011-04-17',
      last_air_date: '2019-05-19',
      number_of_seasons: 8,
      number_of_episodes: 73,
      genres: [
        { id: 10765, name: 'НФ и фэнтези' },
        { id: 18, name: 'драма' },
      ],
    });
  });

  it('brief gives the IMDb id: a film in imdb_id, a series in external_ids', async () => {
    const tmdb = fresh().tmdb(cfg)!;
    await expect(tmdb.brief('movie', 129)).resolves.toMatchObject({
      imdb_id: 'tt0245429',
    });
    await expect(tmdb.brief('tv', 1399)).resolves.toMatchObject({
      external_ids: { imdb_id: 'tt0944947' },
    });
  });

  it("a top's filler: TMDB knows it, its brief has nothing in it", async () => {
    const tmdb = fresh().tmdb(cfg)!;
    for (const [media, id] of [
      ['movie', 9_000_001],
      ['movie', 9_100_250],
      ['tv', 8_000_001],
      ['tv', 8_100_001],
    ] as const) {
      await expect(tmdb.brief(media, id)).resolves.toEqual({ id });
    }
  });

  it('brief gives the IMDb id of every fixture title; an unknown id rejects with 404', async () => {
    const tmdb = fresh().tmdb(cfg)!;
    await expect(tmdb.brief('movie', 603)).resolves.toMatchObject({
      imdb_id: 'tt0133093',
    });
    await expect(tmdb.brief('tv', 94605)).resolves.toMatchObject({
      external_ids: { imdb_id: 'tt11126994' },
    });
    await expect(tmdb.brief('movie', 1)).rejects.toMatchObject({ status: 404 });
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
