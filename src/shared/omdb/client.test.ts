import { describe, expect, it, vi } from 'vitest';
import { createOmdbClient, OmdbError } from './client';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

describe('OMDb client', () => {
  it('asks for one title by its IMDb id with the key', async () => {
    const body = {
      Response: 'True',
      imdbRating: '8.7',
      Awards: 'Won 4 Oscars.',
    };
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(json(body));
    const omdb = createOmdbClient({ key: 'k1', fetch });
    expect(await omdb.title('tt0133093')).toEqual(body);
    const url = new URL(String(fetch.mock.calls[0]![0]));
    expect(url.origin + url.pathname).toBe('https://www.omdbapi.com/');
    expect(url.searchParams.get('i')).toBe('tt0133093');
    expect(url.searchParams.get('apikey')).toBe('k1');
  });

  it('gives back «not found» as an answer, not an error', async () => {
    const body = { Response: 'False', Error: 'Incorrect IMDb ID.' };
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(json(body));
    await expect(
      createOmdbClient({ key: 'k', fetch }).title('tt0'),
    ).resolves.toEqual(body);
  });

  it('a wrong key or the daily limit (401), other statuses and no network are errors', async () => {
    const answers: [() => Promise<Response>, number, string][] = [
      [
        async () => json({ Response: 'False', Error: 'Invalid API key!' }, 401),
        401,
        'OMDb не принял ключ',
      ],
      [async () => new Response('', { status: 503 }), 503, 'OMDb: ошибка 503'],
      [
        () => Promise.reject(new TypeError('Failed to fetch')),
        0,
        'Нет связи с OMDb',
      ],
    ];
    for (const [answer, status, message] of answers) {
      const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(answer);
      const error: unknown = await createOmdbClient({ key: 'k', fetch })
        .title('tt1')
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(OmdbError);
      expect(error).toMatchObject({ status, message });
    }
  });
});
