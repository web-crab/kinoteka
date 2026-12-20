import { describe, expect, it } from 'vitest';
import { unseal } from '../shared/crypto/seal';
import type { Cfg } from '../shared/domain/types';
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

describe('big catalog (dev server)', () => {
  const big = (storage = new MemoryStorage()) =>
    createFakeBackend({ storage, images: 'local', catalog: 'big' });

  it('fills every list: twenty liked, the test titles among them', async () => {
    const { catalog } = await big().github(cfg)!.pull();
    const count = (status: string) =>
      catalog.items.filter((i) => i.status === status).length;
    expect(count('liked')).toBe(20);
    expect(count('later')).toBeGreaterThanOrEqual(12);
    for (const status of ['meh', 'disliked', 'dropped'])
      expect(count(status)).toBeGreaterThanOrEqual(3);
    expect(new Set(catalog.items.map((i) => i.id)).size).toBe(
      catalog.items.length,
    );
    expect(catalog.items.map((i) => i.id)).toContain('movie:603');
  });

  it('every title has a brief and an OMDb answer with a rating', async () => {
    const backend = big();
    const { catalog } = await backend.github(cfg)!.pull();
    for (const item of catalog.items) {
      const brief = await backend.tmdb(cfg)!.brief(item.media, item.tmdb);
      const imdbId = brief.imdb_id ?? brief.external_ids?.imdb_id;
      expect(imdbId, item.title).toMatch(/^tt\d+$/);
      await expect(
        backend.omdb(cfg)!.title(imdbId!),
        item.title,
      ).resolves.toMatchObject({ Response: 'True' });
    }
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

  it('topRated puts fixture titles at their places among filler, 20 a page', async () => {
    const tmdb = fresh().tmdb(cfg)!;
    const first = await tmdb.topRated('movie', 1);
    expect(first.results).toHaveLength(20);
    expect(first.results[10]!.id).toBe(129);
    const sixth = await tmdb.topRated('movie', 6);
    expect(sixth.results[17]!.id).toBe(603);
    const tv = await tmdb.topRated('tv', 1);
    expect(tv.results[2]!.id).toBe(94605);
    expect((await tmdb.topRated('tv', 14)).results).toEqual([]);
  });

  it('brief gives the score of every fixture title; an unknown id rejects with 404', async () => {
    const tmdb = fresh().tmdb(cfg)!;
    await expect(tmdb.brief('movie', 603)).resolves.toMatchObject({
      vote_average: 8.217,
      vote_count: 26450,
    });
    await expect(tmdb.brief('tv', 94605)).resolves.toMatchObject({
      vote_average: 8.7,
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
