import { describe, expect, it, vi } from 'vitest';
import { createKinopoiskClient } from './client';

const answer = (body: unknown, status = 200) =>
  vi
    .fn<typeof globalThis.fetch>()
    .mockImplementation(
      async () => new Response(JSON.stringify(body), { status }),
    );

const asked = (fetch: ReturnType<typeof answer>) => ({
  url: new URL(String(fetch.mock.calls[0]![0])),
  headers: new Headers(fetch.mock.calls[0]![1]?.headers),
});

describe('Kinopoisk client', () => {
  it('finds a title by its IMDb number; the key goes in a header, not in the address', async () => {
    const fetch = answer({ items: [{ kinopoiskId: 301 }] });
    const kinopoisk = createKinopoiskClient({ key: 'secret', fetch });
    expect(await kinopoisk.find('tt0133093')).toBe(301);
    const { url, headers } = asked(fetch);
    expect(url.pathname).toBe('/api/v2.2/films');
    expect(url.searchParams.get('imdbId')).toBe('tt0133093');
    expect(url.href).not.toContain('secret');
    expect(headers.get('X-API-KEY')).toBe('secret');
  });

  it('a title Kinopoisk does not know is null, not an error', async () => {
    const kinopoisk = createKinopoiskClient({
      key: 'k',
      fetch: answer({ items: [] }),
    });
    expect(await kinopoisk.find('tt1')).toBeNull();
  });

  it('asks for reviews by pages, the most useful first', async () => {
    const fetch = answer({ items: [] });
    await createKinopoiskClient({ key: 'k', fetch }).reviews(301, 2);
    const { url } = asked(fetch);
    expect(url.pathname).toBe('/api/v2.2/films/301/reviews');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      page: '2',
      order: 'USER_POSITIVE_RATING_DESC',
    });
  });

  it.each([
    [401, 'Кинопоиск не принял ключ'],
    [402, 'Запросы к Кинопоиску на сегодня кончились'],
    [500, 'Кинопоиск: ошибка 500'],
  ])('says in words what %i means', async (status, message) => {
    const kinopoisk = createKinopoiskClient({
      key: 'k',
      fetch: answer({}, status),
    });
    await expect(kinopoisk.find('tt1')).rejects.toThrow(message);
  });

  it('a silent Kinopoisk is not waited for forever', async () => {
    const kinopoisk = createKinopoiskClient({
      key: 'k',
      fetch: vi.fn<typeof globalThis.fetch>((_, init) => {
        expect(init?.signal).toBeInstanceOf(AbortSignal);
        return Promise.reject(new DOMException('', 'TimeoutError'));
      }),
    });
    await expect(kinopoisk.find('tt1')).rejects.toThrow(
      'Кинопоиск не отвечает',
    );
  });

  it('no network is said in words too', async () => {
    const kinopoisk = createKinopoiskClient({
      key: 'k',
      fetch: vi
        .fn<typeof globalThis.fetch>()
        .mockRejectedValue(new TypeError('Failed to fetch')),
    });
    await expect(kinopoisk.find('tt1')).rejects.toThrow(
      'Нет связи с Кинопоиском',
    );
  });
});
