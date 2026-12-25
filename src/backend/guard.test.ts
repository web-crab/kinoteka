import { expect, it, vi } from 'vitest';
import { MemoryStorage } from '../shared/storage/memory';
import { createFakeBackend } from './fake';
import { installNetworkGuard } from './guard';

it('rejects api.github.com, api.themoviedb.org and omdbapi.com and lets other hosts through', async () => {
  const network = vi
    .fn<typeof fetch>()
    .mockImplementation(async () => new Response('ok'));
  const target = { fetch: network };
  installNetworkGuard(target);
  const guarded = target.fetch;
  installNetworkGuard(target);
  expect(target.fetch).toBe(guarded);

  await expect(
    target.fetch('https://api.github.com/repos/a/b'),
  ).rejects.toThrow('api.github.com');
  await expect(
    target.fetch(new Request('https://api.themoviedb.org/3/movie/603')),
  ).rejects.toThrow('api.themoviedb.org');
  await expect(
    target.fetch('https://query.wikidata.org/sparql?query=x'),
  ).rejects.toThrow('query.wikidata.org');
  await expect(
    target.fetch(new URL('https://uploads.github.com/x')),
  ).rejects.toThrow();
  await expect(
    target.fetch('https://www.omdbapi.com/?i=tt0133093&apikey=k'),
  ).rejects.toThrow('www.omdbapi.com');
  expect(network).not.toHaveBeenCalled();

  await expect(
    target.fetch('https://image.tmdb.org/t/p/w185/x.jpg'),
  ).resolves.toBeInstanceOf(Response);
  await expect(target.fetch('/kinoteka/access.json')).resolves.toBeInstanceOf(
    Response,
  );
  expect(network).toHaveBeenCalledTimes(2);
});

it('the fake backend blocks the real APIs as soon as it is created', async () => {
  createFakeBackend({ storage: new MemoryStorage(), images: 'local' });
  await expect(fetch('https://api.github.com/')).rejects.toThrow(
    'api.github.com',
  );
});
