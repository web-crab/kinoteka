import { describe, expect, it } from 'vitest';
import fixture from '../../backend/fixtures/catalog.json';
import { fix } from './catalog';
import {
  countByStatus,
  emptyState,
  normalizeView,
  pruneView,
  renameInView,
  searchCatalog,
  tagFacets,
  visibleItems,
} from './filters';

const c = fix(fixture);
const items = c.items;

describe('sections', () => {
  it('counts titles per status with the kind filter', () => {
    expect(countByStatus(items, 'all')).toEqual({
      later: 3,
      liked: 3,
      meh: 1,
      disliked: 1,
      dropped: 1,
    });
    expect(countByStatus(items, 'cartoon')).toMatchObject({
      later: 2,
      liked: 0,
    });
  });

  it('lists tags of the section with counts, keeping selected ones at zero', () => {
    expect(tagFacets(c, { st: 'liked', kd: 'all', tg: ['однажды'] })).toEqual([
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
      }).map((i) => i.id),
    ).toEqual(['movie:550']);
    expect(
      visibleItems(c, { st: 'liked', kd: 'all', tg: [] }).map((i) => i.id),
    ).toEqual(['movie:603', 'movie:550', 'tv:94605']);
  });

  it('puts a title without updated last', () => {
    expect(visibleItems(c, { st: 'later', kd: 'all', tg: [] }).at(-1)!.id).toBe(
      'movie:4935',
    );
  });

  it('tells which empty state to show', () => {
    expect(emptyState(c, { st: 'liked', kd: 'all', tg: ['однажды'] })).toBe(
      'tags',
    );
    expect(emptyState(c, { st: 'liked', kd: 'series', tg: [] })).toBe(
      'section',
    );
    expect(
      emptyState({ items: [], tags: [] }, { st: 'later', kd: 'all', tg: [] }),
    ).toBe('catalog');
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
    });
    expect(normalizeView({ st: 'bogus', kd: 1, tg: 'x' })).toEqual({
      st: 'later',
      kd: 'all',
      tg: [],
    });
    expect(normalizeView(null)).toEqual({ st: 'later', kd: 'all', tg: [] });
  });

  it('drops deleted tags and renames selected ones', () => {
    expect(
      pruneView({ st: 'liked', kd: 'all', tg: ['однажды', 'gone'] }, c).tg,
    ).toEqual(['однажды']);
    expect(
      renameInView({ st: 'liked', kd: 'all', tg: ['a', 'b'] }, 'a', 'b').tg,
    ).toEqual(['b']);
  });
});
