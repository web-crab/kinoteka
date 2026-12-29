import { describe, expect, it, vi } from 'vitest';
import { createTmdbClient, TmdbError } from './client';

const ok = () =>
  new Response(JSON.stringify({ results: [] }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });

const recorder = () =>
  vi.fn<typeof globalThis.fetch>().mockImplementation(async () => ok());

const urlOf = (fetch: ReturnType<typeof recorder>, n: number) =>
  new URL(String(fetch.mock.calls[n]![0]));

const answer = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });

describe('TMDB client', () => {
  it('search: the next pages are asked by number', async () => {
    const fetch = recorder();
    await createTmdbClient({ key: 'abc123', fetch }).search('матрица', {
      page: 3,
    });
    expect(urlOf(fetch, 0).pathname).toBe('/3/search/multi');
    expect(urlOf(fetch, 0).searchParams.get('page')).toBe('3');
  });

  it('trending: of the week, films and series apart, by pages', async () => {
    const fetch = recorder();
    const tmdb = createTmdbClient({ key: 'abc123', fetch });
    await tmdb.trending('tv');
    await tmdb.trending('movie', 2);
    expect(urlOf(fetch, 0).pathname).toBe('/3/trending/tv/week');
    expect(urlOf(fetch, 1).pathname).toBe('/3/trending/movie/week');
    expect(urlOf(fetch, 1).searchParams.get('page')).toBe('2');
  });

  it('search with a year: films and series asked apart, each by its year; the films first', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockImplementation(async (input) =>
        new URL(String(input)).pathname.endsWith('/movie')
          ? answer({ results: [{ id: 841, title: 'Дюна' }] })
          : answer({ results: [{ id: 7, name: 'Дюна: сериал' }] }),
      );
    const tmdb = createTmdbClient({ key: 'abc123', fetch });
    const found = await tmdb.search(' дюна ', { year: 1984 });
    const asked = [0, 1].map((n) => urlOf(fetch, n));
    expect(asked.map((u) => u.pathname)).toEqual([
      '/3/search/movie',
      '/3/search/tv',
    ]);
    expect(Object.fromEntries(asked[0]!.searchParams)).toEqual({
      language: 'ru-RU',
      query: 'дюна',
      include_adult: 'false',
      year: '1984',
      api_key: 'abc123',
    });
    expect(asked[1]!.searchParams.get('first_air_date_year')).toBe('1984');
    expect(asked[1]!.searchParams.has('year')).toBe(false);
    expect(found.results.map((r) => [r.media_type, r.id])).toEqual([
      ['movie', 841],
      ['tv', 7],
    ]);
  });

  it('uses Bearer for v4 tokens and api_key for v3 keys', async () => {
    const fetch = recorder();
    await createTmdbClient({ key: 'eyJhbGciOi.v4', fetch }).search('матрица');
    await createTmdbClient({ key: 'abc123', fetch }).search('матрица');
    expect(urlOf(fetch, 0).searchParams.has('api_key')).toBe(false);
    expect(fetch.mock.calls[0]![1]?.headers).toEqual({
      Authorization: 'Bearer eyJhbGciOi.v4',
    });
    expect(urlOf(fetch, 1).searchParams.get('api_key')).toBe('abc123');
    expect(fetch.mock.calls[1]![1]?.headers).toEqual({});
  });

  it('sends language=ru-RU, the path and the params of each request', async () => {
    const fetch = recorder();
    const tmdb = createTmdbClient({ key: 'abc123', fetch });
    await tmdb.search('  матрица ');
    await tmdb.details('tv', 1399);
    await tmdb.person(6384);
    const [search, details, person] = [0, 1, 2].map((n) => urlOf(fetch, n));
    expect(search!.origin + search!.pathname).toBe(
      'https://api.themoviedb.org/3/search/multi',
    );
    expect(Object.fromEntries(search!.searchParams)).toEqual({
      language: 'ru-RU',
      query: 'матрица',
      include_adult: 'false',
      api_key: 'abc123',
    });
    expect(details!.pathname).toBe('/3/tv/1399');
    expect(details!.searchParams.get('language')).toBe('ru-RU');
    expect(person!.pathname).toBe('/3/person/6384');
  });

  it('details asks for release dates of a film and content ratings and external ids of a series', async () => {
    const fetch = recorder();
    const tmdb = createTmdbClient({ key: 'abc123', fetch });
    await tmdb.details('movie', 603);
    await tmdb.details('tv', 1399);
    expect(urlOf(fetch, 0).searchParams.get('append_to_response')).toBe(
      'credits,recommendations,release_dates,images,videos',
    );
    expect(urlOf(fetch, 1).searchParams.get('append_to_response')).toBe(
      'credits,recommendations,content_ratings,external_ids,images,videos',
    );
  });

  it('details asks for the pictures without a language, for the frames, and the posters in Russian and English', async () => {
    const fetch = recorder();
    const tmdb = createTmdbClient({ key: 'abc123', fetch });
    await tmdb.details('movie', 603);
    await tmdb.details('tv', 1399);
    for (const i of [0, 1]) {
      expect(urlOf(fetch, i).searchParams.get('include_image_language')).toBe(
        'ru,en,null',
      );
    }
  });

  it('details asks for the videos in Russian and English: a trailer is rarely in Russian', async () => {
    const fetch = recorder();
    await createTmdbClient({ key: 'abc123', fetch }).details('movie', 603);
    expect(urlOf(fetch, 0).searchParams.get('include_video_language')).toBe(
      'ru,en',
    );
  });

  it('season asks /tv/:id/season/:n in Russian, with who made its episodes', async () => {
    const fetch = recorder();
    await createTmdbClient({ key: 'abc123', fetch }).season(100088, 3);
    const url = urlOf(fetch, 0);
    expect(url.pathname).toBe('/3/tv/100088/season/3');
    expect(url.searchParams.get('append_to_response')).toBe(
      'aggregate_credits',
    );
    expect(url.searchParams.get('language')).toBe('ru-RU');
  });

  it('a chosen season asks for its regulars and who made its episodes', async () => {
    const fetch = recorder();
    await createTmdbClient({ key: 'abc123', fetch }).seasonWindow(1399, 1);
    const url = urlOf(fetch, 0);
    expect(url.pathname).toBe('/3/tv/1399/season/1');
    expect(url.searchParams.get('append_to_response')).toBe(
      'credits,aggregate_credits',
    );
  });

  it('person asks for combined credits, external ids and photos', async () => {
    const fetch = recorder();
    await createTmdbClient({ key: 'abc123', fetch }).person(2975);
    expect(urlOf(fetch, 0).searchParams.get('append_to_response')).toBe(
      'combined_credits,external_ids,images',
    );
  });

  it('recommendations are asked by the page', async () => {
    const fetch = recorder();
    const tmdb = createTmdbClient({ key: 'abc123', fetch });
    await tmdb.recommendations('tv', 1399, 3);
    expect(urlOf(fetch, 0).pathname).toBe('/3/tv/1399/recommendations');
    expect(urlOf(fetch, 0).searchParams.get('page')).toBe('3');
  });

  it('collection asks /collection/:id in Russian', async () => {
    const fetch = recorder();
    await createTmdbClient({ key: 'abc123', fetch }).collection(2344);
    const url = urlOf(fetch, 0);
    expect(url.pathname).toBe('/3/collection/2344');
    expect(url.searchParams.get('language')).toBe('ru-RU');
  });

  it('maps 401 to «TMDB не принял ключ» and other statuses to «TMDB: ошибка N»', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(new Response('{}', { status: 401 }))
      .mockResolvedValueOnce(new Response('{}', { status: 404 }));
    const tmdb = createTmdbClient({ key: 'abc123', fetch });
    const first = tmdb.details('movie', 1);
    await expect(first).rejects.toBeInstanceOf(TmdbError);
    await expect(first).rejects.toMatchObject({
      status: 401,
      message: 'TMDB не принял ключ',
    });
    await expect(tmdb.details('movie', 2)).rejects.toMatchObject({
      status: 404,
      message: 'TMDB: ошибка 404',
    });
  });

  it('turns a failed fetch into «Нет связи с TMDB» with status 0', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(
      createTmdbClient({ key: 'abc123', fetch }).person(1),
    ).rejects.toMatchObject({ status: 0, message: 'Нет связи с TMDB' });
  });
});
