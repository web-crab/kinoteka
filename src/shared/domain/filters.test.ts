import { describe, expect, it } from 'vitest';
import fixture from '../../backend/fixtures/catalog.json';
import { fix } from './catalog';
import type { Item } from './types';
import {
  countByStatus,
  kindCounts,
  normalizeView,
  searchCatalog,
  tagCounts,
  tagLabel,
  tagLists,
  visibleItems,
} from './filters';

const c = fix(fixture);
const items = c.items;

describe('sections', () => {
  it('counts every title of each list', () => {
    // A list's count is the whole list: the type and the tags never change it.
    expect(countByStatus(items)).toEqual({
      later: 3,
      liked: 3,
      watched: 2,
      dropped: 1,
    });
  });

  it('shows the titles of a list, of its type, newest first', () => {
    expect(visibleItems(c, { st: 'liked', kd: 'all' }).map((i) => i.id)).toEqual(
      ['movie:603', 'movie:550', 'tv:94605'],
    );
    expect(
      visibleItems(c, { st: 'liked', kd: 'film' }).map((i) => i.id),
    ).toEqual(['movie:603', 'movie:550']);
  });

  it('a tag is a list of its own: its titles of every list, newest first', () => {
    const friends = 'с друзьями';
    expect(
      visibleItems(c, { st: 'liked', kd: 'all' }, friends).map((i) => i.id),
    ).toEqual(['movie:550', 'movie:129']);
    // The type narrows it, as it does a list.
    expect(
      visibleItems(c, { st: 'liked', kd: 'cartoon' }, friends).map((i) => i.id),
    ).toEqual(['movie:129']);
  });

  it('tags as lists: every one, an empty one too, with its titles of the whole catalog; shown with a capital letter', () => {
    expect(tagLists(c)).toEqual([
      { tag: 'пересмотреть', count: 2 },
      { tag: 'с друзьями', count: 2 },
      { tag: 'однажды', count: 0 },
    ]);
    expect(tagLabel('с друзьями')).toBe('С друзьями');
    expect(tagLabel('')).toBe('');
  });

  it('counts the titles of each tag, a title without a list among them', () => {
    const loose = { ...items[0]!, id: 'movie:1', status: undefined };
    expect(tagCounts([...items, loose]).get('пересмотреть')).toBe(3);
    // A tag's list holds only the titles that are in a list.
    expect(tagLists({ ...c, items: [...items, loose] })[0]).toEqual({
      tag: 'пересмотреть',
      count: 2,
    });
  });

  it('a title without updated goes by the date it was added', () => {
    const newer = fix(structuredClone(fixture));
    newer.items.find((i) => i.id === 'movie:4935')!.added =
      '2027-01-01T00:00:00.000Z';
    const first = (from: typeof c) =>
      visibleItems(from, { st: 'later', kd: 'all' })[0]!.id;
    expect(first(newer)).toBe('movie:4935');
    expect(first(c)).not.toBe('movie:4935');
  });
});

describe('searchCatalog', () => {
  it('ignores case and treats ё as е', () => {
    expect(
      searchCatalog(items, 'УНЕСЕННЫЕ', 'all').map((i) => i.title),
    ).toEqual(['Унесённые призраками']);
  });

  it('matches original titles and tags', () => {
    expect(searchCatalog(items, 'matrix', 'all').map((i) => i.id)).toEqual([
      'movie:603',
    ]);
    expect(searchCatalog(items, 'друзь', 'all')).toHaveLength(2);
  });

  it('copes with a record without orig and tags', () => {
    expect(searchCatalog(items, 'замок', 'all')).toHaveLength(1);
  });

  it('applies the kind filter and finds nothing for a blank query', () => {
    expect(searchCatalog(items, 'друзь', 'film').map((i) => i.id)).toEqual([
      'movie:550',
    ]);
    expect(searchCatalog(items, '   ', 'all')).toEqual([]);
  });
});

describe('view', () => {
  it('normalizes stored views', () => {
    expect(normalizeView({ st: 'liked', kd: 'all' })).toEqual({
      st: 'liked',
      kd: 'all',
    });
    expect(normalizeView({ st: 'bogus', kd: 1 })).toEqual({
      st: 'later',
      kd: 'all',
    });
    expect(normalizeView(null)).toEqual({ st: 'later', kd: 'all' });
    // The tag choice a view kept before, when tags narrowed a list, is left out.
    expect(
      normalizeView({ st: 'liked', kd: 'film', tg: ['a'], nt: true }),
    ).toEqual({ st: 'liked', kd: 'film' });
  });
});

describe('the types of the search', () => {
  // A TMDB title: not in the catalog.
  const tmdb: Item[] = [{ ...items[3]!, id: 'movie:1', title: 'Другой фильм' }];

  it('counts the own matches of the query and the TMDB titles', () => {
    expect(kindCounts(c, 'друзь', tmdb)).toEqual({
      all: 3,
      film: 2,
      series: 0,
      cartoon: 1,
      animseries: 0,
    });
  });

  it("a title saved from TMDB's of the search counts once", () => {
    // It stays among TMDB's until the next query, and the catalog's own search finds it too.
    const saved = searchCatalog(items, 'друзь', 'all')[0]!;
    const found = [...tmdb, { ...saved, status: undefined, tags: undefined }];
    expect(kindCounts(c, 'друзь', found)).toEqual(
      kindCounts(c, 'друзь', tmdb),
    );
  });

  it("on the search's first page: only its recent titles", () => {
    // «Матрица» from the catalog, and a TMDB title.
    const recent = [items[0]!, ...tmdb];
    expect(kindCounts(c, '', recent)).toMatchObject({
      all: 2,
      film: 2,
      animseries: 0,
    });
    expect(kindCounts(c, '', []).all).toBe(0);
  });
});
