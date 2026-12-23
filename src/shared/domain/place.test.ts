import { describe, expect, it } from 'vitest';
import {
  listOf,
  pickHome,
  pickList,
  pickTop,
  readCatalogSearch,
  sameView,
  searchFor,
  toPlace,
  toSearch,
  withCatalog,
  type CatalogPlace,
} from './place';
import type { KindFilter, View } from './types';

const LAST: View = { st: 'liked', kd: 'film', tg: ['x'], nt: false };

const list = (view: Partial<View>): CatalogPlace => ({
  view: { st: 'later', kd: 'all', tg: [], nt: false, ...view },
  searching: false,
  q: '',
});
const search = (view: Partial<View>, q: string): CatalogPlace => ({
  view: { st: 'liked', kd: 'all', tg: [], nt: false, ...view },
  searching: true,
  q,
});
/** A top: its type is the catalog's. */
const top = (kind: KindFilter, view: Partial<View> = {}): CatalogPlace => ({
  view: { st: 'liked', tg: [], nt: false, ...view, kd: kind },
  searching: false,
  q: '',
  top: kind,
});

describe('the address', () => {
  it('keeps what it knows and drops the rest', () => {
    expect(
      readCatalogSearch({
        st: 'liked',
        kind: 'film',
        tag: ['a', 'a', 1, 'b'],
        q: 'мат',
        x: 1,
      }),
    ).toEqual({ st: 'liked', kind: 'film', tag: ['a', 'b'], q: 'мат' });
    // «Всё» is no kind of its own: the address says it by having none.
    expect(
      readCatalogSearch({ st: 'nope', kind: 'all', tag: 'x', notag: 'true' }),
    ).toEqual({});
    // A query of digits comes parsed as a number.
    expect(readCatalogSearch({ q: 42 })).toEqual({ q: '42' });
  });

  it('the top of a type, or of all («Всё»)', () => {
    expect(readCatalogSearch({ top: 'film' })).toEqual({ top: 'film' });
    expect(readCatalogSearch({ top: 'cartoon' })).toEqual({ top: 'cartoon' });
    expect(readCatalogSearch({ top: 'animseries', kind: 'film' })).toEqual({
      top: 'animseries',
      kind: 'film',
    });
    expect(readCatalogSearch({ top: 'person' })).toEqual({});
    expect(readCatalogSearch({ top: 'all' })).toEqual({ top: 'all' });
    // A TMDB media is no type.
    expect(readCatalogSearch({ top: 'movie' })).toEqual({});
    expect(readCatalogSearch({ top: true })).toEqual({});
  });

  it('«Без тегов» only without tags', () => {
    expect(readCatalogSearch({ notag: true })).toEqual({ notag: true });
    expect(readCatalogSearch({ notag: true, tag: ['a'] })).toEqual({
      tag: ['a'],
    });
  });
});

describe('the place of an address', () => {
  it('a bare address is the home page, over the last list', () => {
    expect(toPlace({}, LAST)).toEqual({
      view: LAST,
      searching: false,
      q: '',
      home: true,
    });
  });

  it('a list with its type and tags; a list has no query', () => {
    expect(toPlace({ st: 'watched', tag: ['a'], q: 'мат' }, LAST)).toEqual(
      list({ st: 'watched', tg: ['a'] }),
    );
    // Without a list the type alone shows the first list.
    expect(toPlace({ kind: 'series' }, LAST)).toEqual(list({ kd: 'series' }));
  });

  it('a query without a list is the search, an empty one its first page', () => {
    expect(toPlace({ q: 'мат', kind: 'film', notag: true }, LAST)).toEqual(
      search({ kd: 'film', nt: true }, 'мат'),
    );
    expect(toPlace({ q: '' }, LAST)).toEqual(search({}, ''));
  });

  it("the top, whatever else the address says; under it the last list, the top's type its type", () => {
    expect(toPlace({ top: 'series' }, LAST)).toEqual({
      view: { ...LAST, kd: 'series' },
      searching: false,
      q: '',
      top: 'series',
    });
    expect(toPlace({ top: 'all', st: 'watched', q: 'мат' }, LAST)).toEqual({
      view: { ...LAST, kd: 'all' },
      searching: false,
      q: '',
      top: 'all',
    });
  });

  it('the top is written as the top alone', () => {
    expect(toSearch(top('series', { tg: ['a'] }))).toEqual({
      top: 'series',
    });
  });

  it('the list on screen: none on the search and in the top', () => {
    expect(listOf(list({ st: 'watched' }))).toBe('watched');
    expect(listOf(search({}, 'мат'))).toBeNull();
    expect(listOf(top('film'))).toBeNull();
  });

  it('writes a place out in full', () => {
    expect(toSearch(list(LAST))).toEqual({
      st: 'liked',
      kind: 'film',
      tag: ['x'],
    });
    expect(toSearch(list({ nt: true }))).toEqual({ st: 'later', notag: true });
    // An empty query is the search's first page.
    expect(toSearch(search({ kd: 'cartoon' }, ''))).toEqual({
      kind: 'cartoon',
      q: '',
    });
  });

  it('views are the same when they show the same', () => {
    expect(sameView(LAST, { ...LAST, tg: ['x'] })).toBe(true);
    expect(sameView(LAST, { ...LAST, tg: [] })).toBe(false);
    expect(sameView(LAST, { ...LAST, st: 'watched' })).toBe(false);
  });
});

describe('moves', () => {
  it('another list drops the tags and keeps the type', () => {
    const here = list({ kd: 'film', tg: ['a'] });
    expect(pickList(here, 'watched')).toEqual(list({ st: 'watched', kd: 'film' }));
    // The same list stays as it is.
    expect(pickList(here, 'later')).toBe(here);
    // From the search: the list, without the query.
    expect(pickList(search({ tg: ['a'] }, 'мат'), 'later')).toEqual(list({}));
    // From the top: the list, even the one under it, of the top's type.
    expect(pickList(top('film', { st: 'later' }), 'later')).toEqual(
      list({ kd: 'film' }),
    );
  });

  it("the type is one for the lists, the search and the top: a top's type is the catalog's", () => {
    const here = list({ kd: 'film', tg: ['a'] });
    expect(pickTop(here, 'series')).toEqual(
      top('series', { st: 'later', tg: ['a'] }),
    );
    expect(pickTop(top('series'), 'cartoon')).toEqual(top('cartoon'));
    expect(searchFor(top('series', { tg: ['a'] }), '')).toEqual(
      search({ kd: 'series' }, ''),
    );
  });

  it('a query opens the search; the tags go when the place changes', () => {
    expect(searchFor(list({ kd: 'film', tg: ['a'] }), 'мат')).toEqual(
      search({ st: 'later', kd: 'film' }, 'мат'),
    );
    // Within the results they stay; between the first page and the results they go.
    expect(searchFor(search({ tg: ['a'] }, 'м'), 'ма')).toEqual(
      search({ tg: ['a'] }, 'ма'),
    );
    expect(searchFor(search({ tg: ['a'] }, ''), 'м')).toEqual(search({}, 'м'));
    expect(searchFor(search({ tg: ['a'] }, 'м'), '')).toEqual(search({}, ''));
  });

  it("the catalog's part of an address replaces its own, a window's part stays", () => {
    expect(
      withCatalog(
        { sort: 'new', st: 'liked', tag: ['a'], q: 'x', top: 'series' },
        { kind: 'film', q: 'мат' },
      ),
    ).toEqual({ sort: 'new', kind: 'film', q: 'мат' });
  });
});

describe('the home page', () => {
  const home: CatalogPlace = {
    view: LAST,
    searching: false,
    q: '',
    home: true,
  };

  it('is the bare address, and shows no list', () => {
    expect(toSearch(home)).toEqual({});
    expect(toPlace(toSearch(home), LAST)).toEqual(home);
    expect(listOf(home)).toBeNull();
  });

  it('is one step from a list, the search and a top; the last list stays under it', () => {
    expect(pickHome(list({ st: 'watched', kd: 'film', tg: ['a'] }))).toEqual({
      view: { st: 'watched', kd: 'film', tg: ['a'], nt: false },
      searching: false,
      q: '',
      home: true,
    });
    expect(pickHome(search({}, 'мат')).home).toBe(true);
    expect(pickHome(search({}, 'мат')).searching).toBe(false);
    expect(pickHome(top('film')).top).toBeUndefined();
  });

  it('a list from it starts without the tag choice, of the last type', () => {
    expect(pickList(home, 'liked')).toEqual({
      view: { st: 'liked', kd: 'film', tg: [], nt: false },
      searching: false,
      q: '',
    });
  });

  it('the search and a top leave it', () => {
    expect(searchFor(home, 'м').home).toBeUndefined();
    expect(pickTop(home, 'all').home).toBeUndefined();
  });

  it('a type or a tag without a list is a list, as before', () => {
    expect(toPlace({ kind: 'series' }, LAST).home).toBeUndefined();
    expect(toPlace({ tag: ['a'] }, LAST).home).toBeUndefined();
  });
});
