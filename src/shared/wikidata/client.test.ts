import { expect, it, vi } from 'vitest';
import { createWikidataClient, WikidataError } from './client';

const ok = () =>
  new Response(JSON.stringify({ results: { bindings: [] } }), {
    status: 200,
    headers: { 'content-type': 'application/sparql-results+json' },
  });

it('asks query.wikidata.org for the awards of one IMDb id', async () => {
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(ok());
  await expect(
    createWikidataClient({ fetch }).awards('tt0133093'),
  ).resolves.toEqual({ results: { bindings: [] } });
  const url = new URL(String(fetch.mock.calls[0]![0]));
  expect(url.origin + url.pathname).toBe('https://query.wikidata.org/sparql');
  expect(url.searchParams.get('format')).toBe('json');
  const query = url.searchParams.get('query') ?? '';
  for (const part of [
    'wdt:P345 "tt0133093"',
    'P166',
    'P1411',
    'pq:P585',
    'pq:P1686',
    'wdt:P4947',
    'wdt:P4983',
    '"ru,en"',
  ]) {
    expect(query).toContain(part);
  }
});

it('refuses an id that is not tt or nm digits, without a request', async () => {
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(ok());
  await expect(
    createWikidataClient({ fetch }).awards('tt1" } DROP'),
  ).rejects.toBeInstanceOf(WikidataError);
  expect(fetch).not.toHaveBeenCalled();
});

it('no network is «Нет связи с Wikidata», a bad status «Wikidata: ошибка N»', async () => {
  const offline = vi
    .fn<typeof globalThis.fetch>()
    .mockRejectedValue(new TypeError('Failed to fetch'));
  await expect(
    createWikidataClient({ fetch: offline }).awards('nm0000401'),
  ).rejects.toMatchObject({ status: 0, message: 'Нет связи с Wikidata' });
  const failing = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValue(new Response('', { status: 500 }));
  await expect(
    createWikidataClient({ fetch: failing }).awards('nm0000401'),
  ).rejects.toMatchObject({ status: 500, message: 'Wikidata: ошибка 500' });
});
