import { describe, expect, it, vi } from 'vitest';
import box from './fixtures/access.json';
import { createRealBackend } from './real';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

describe('real backend', () => {
  it('reads access.json beside the site without caches', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(json(box));
    const real = createRealBackend({ fetch, base: '/kinoteka/' });
    expect(await real.accessBox()).toEqual(box);
    expect(String(fetch.mock.calls[0]![0])).toMatch(
      /^\/kinoteka\/access\.json\?t=\d+$/,
    );
    expect(fetch.mock.calls[0]![1]).toMatchObject({ cache: 'no-store' });
  });

  it('accessBox returns null on 404, on a network error and for a file that is not a login box', async () => {
    const answers = [
      () => Promise.resolve(new Response('Not Found', { status: 404 })),
      () => Promise.reject(new TypeError('Failed to fetch')),
      () => Promise.resolve(json({ hello: 'world' })),
      () => Promise.resolve(new Response('<html>', { status: 200 })),
    ];
    for (const answer of answers) {
      const real = createRealBackend({
        fetch: vi.fn<typeof globalThis.fetch>().mockImplementation(answer),
        base: '/kinoteka/',
      });
      expect(await real.accessBox()).toBeNull();
    }
  });

  it('makes clients from the config, with the default data repo', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(json({ message: 'Not Found' }, 404));
    const real = createRealBackend({ fetch });
    expect(real.github({ tmdb: 'k', gh: '', repo: 'a/b' })).toBeNull();
    expect(real.tmdb({ tmdb: '', gh: 't', repo: 'a/b' })).toBeNull();
    expect(real.tmdb({ tmdb: 'k', gh: '', repo: '' })).not.toBeNull();
    expect(real.omdb({ tmdb: 'k', gh: 't', repo: '', omdb: '' })).toBeNull();
    expect(real.omdb({ tmdb: '', gh: '', repo: '' })).toBeNull();
    expect(real.omdb({ tmdb: '', gh: '', repo: '', omdb: 'o' })).not.toBeNull();
    await real.github({ tmdb: '', gh: 't', repo: '' })!.pull();
    expect(String(fetch.mock.calls[0]![0])).toContain(
      '/repos/web-crab/kinoteka-data/contents/data.json',
    );
    expect(real).toMatchObject({ mode: 'real', kvPrefix: 'kt.' });
    expect(real.testPassword).toBeUndefined();
    expect(real.imageUrl('/p.jpg', 'w500')).toBe(
      'https://image.tmdb.org/t/p/w500/p.jpg',
    );
  });
});
