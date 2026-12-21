import { describe, expect, it } from 'vitest';
import fixture from '../../backend/fixtures/catalog.json';
import { fix } from './catalog';
import type { Item, View } from './types';
import {
  countByStatus,
  kindCounts,
  normalizeView,
  pruneView,
  renameInView,
  searchCatalog,
  tagFacets,
  untaggedCount,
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
      meh: 1,
      disliked: 1,
      dropped: 1,
    });
  });

  it('lists tags of the section with counts, keeping selected ones at zero', () => {
    expect(
      tagFacets(c, { st: 'liked', kd: 'all', tg: ['однажды'], nt: false }),
    ).toEqual([
      { tag: 'пересмотреть', count: 2, selected: false },
      { tag: 'с друзьями', count: 1, selected: false },
      { tag: 'однажды', count: 0, selected: true },
    ]);
  });

  it('shows titles that have all selected tags, newest first', () => {
    expect(
      visibleItems(c, {
        st: 'liked',
        kd: 'all',
        tg: ['пересмотреть', 'с друзьями'],
        nt: false,
      }).map((i) => i.id),
    ).toEqual(['movie:550']);
    expect(
      visibleItems(c, { st: 'liked', kd: 'all', tg: [], nt: false }).map(
        (i) => i.id,
      ),
    ).toEqual(['movie:603', 'movie:550', 'tv:94605']);
  });

  it('puts a title without updated last', () => {
    expect(
      visibleItems(c, { st: 'later', kd: 'all', tg: [], nt: false }).at(-1)!.id,
    ).toBe('movie:4935');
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
      tg: [],
      nt: false,
    });
    expect(normalizeView({ st: 'bogus', kd: 1, tg: 'x', nt: 'yes' })).toEqual({
      st: 'later',
      kd: 'all',
      tg: [],
      nt: false,
    });
    expect(normalizeView(null)).toEqual({
      st: 'later',
      kd: 'all',
      tg: [],
      nt: false,
    });
    expect(normalizeView({ nt: true }).nt).toBe(true);
    // «Без тегов» and a tag exclude each other: a tag wins.
    expect(normalizeView({ tg: ['a'], nt: true })).toMatchObject({
      tg: ['a'],
      nt: false,
    });
  });

  it('drops deleted tags and renames selected ones', () => {
    expect(
      pruneView(
        { st: 'liked', kd: 'all', tg: ['однажды', 'gone'], nt: false },
        c,
      ).tg,
    ).toEqual(['однажды']);
    expect(
      renameInView(
        { st: 'liked', kd: 'all', tg: ['a', 'b'], nt: false },
        'a',
        'b',
      ).tg,
    ).toEqual(['b']);
  });
});

describe('places, types and «Без тегов»', () => {
  const view = (v: Partial<View> = {}): View => ({
    st: 'liked',
    kd: 'all',
    tg: [],
    nt: false,
    ...v,
  });
  // A TMDB title: not in the catalog, so without tags.
  const tmdb: Item[] = [{ ...items[3]!, id: 'movie:1', title: 'Другой фильм' }];

  it('«Без тегов» keeps only titles without tags and has its own count', () => {
    expect(visibleItems(c, view({ nt: true })).map((i) => i.id)).toEqual([
      'tv:94605',
    ]);
    expect(untaggedCount(c, view())).toBe(1);
    expect(untaggedCount(c, view({ st: 'later', kd: 'cartoon' }))).toBe(1);
  });

  it('counts each type in the place; the tag choice does not change them', () => {
    expect(kindCounts(c, view())).toEqual({
      all: 3,
      film: 2,
      series: 0,
      cartoon: 0,
      animseries: 1,
    });
    expect(kindCounts(c, view({ tg: ['с друзьями'] }))).toEqual(
      kindCounts(c, view()),
    );
    expect(kindCounts(c, view({ nt: true }))).toEqual(kindCounts(c, view()));
  });

  it('in a search the place is the own matches and the TMDB titles', () => {
    expect(tagFacets(c, view({ st: 'later' }), 'друзь')).toEqual([
      { tag: 'пересмотреть', count: 1, selected: false },
      { tag: 'с друзьями', count: 2, selected: false },
    ]);
    expect(kindCounts(c, view(), 'друзь', tmdb)).toMatchObject({
      all: 3,
      film: 2,
      cartoon: 1,
    });
    expect(
      kindCounts(c, view({ tg: ['с друзьями'] }), 'друзь', tmdb),
    ).toMatchObject({ all: 3, film: 2, cartoon: 1 });
    expect(untaggedCount(c, view(), 'друзь', tmdb)).toBe(1);
  });

  it("a title saved from TMDB's of the search counts once, with its own tags", () => {
    // It stays among TMDB's until the next query, and the catalog's own search finds it too.
    const saved = searchCatalog(items, 'друзь', 'all')[0]!;
    const found = [...tmdb, { ...saved, status: undefined, tags: undefined }];
    expect(kindCounts(c, view(), 'друзь', found)).toEqual(
      kindCounts(c, view(), 'друзь', tmdb),
    );
    expect(untaggedCount(c, view(), 'друзь', found)).toBe(1);
    expect(tagFacets(c, view(), 'друзь', found)).toEqual(
      tagFacets(c, view(), 'друзь', tmdb),
    );
  });

  it('on the empty search page the place is only the recent titles', () => {
    // Матрица (a film tagged «пересмотреть») from the catalog, and a TMDB title.
    const recent = [items[0]!, ...tmdb];
    expect(kindCounts(c, view(), '', recent, true)).toMatchObject({
      all: 2,
      film: 2,
      animseries: 0,
    });
    expect(tagFacets(c, view(), '', recent, true)).toEqual([
      { tag: 'пересмотреть', count: 1, selected: false },
    ]);
    expect(untaggedCount(c, view(), '', recent, true)).toBe(1);
    expect(kindCounts(c, view(), '', [], true).all).toBe(0);
  });
});
