import { describe, expect, it } from 'vitest';
import {
  enterSearch,
  pickList,
  readCatalogSearch,
  sameView,
  toPlace,
  toSearch,
  withQuery,
  type CatalogPlace,
} from './place';
import type { View } from './types';

const LAST: View = { st: 'liked', kd: 'film', tg: ['x'], nt: false };

const list = (view: Partial<View>, q = ''): CatalogPlace => ({
  view: { st: 'later', kd: 'all', tg: [], nt: false, ...view },
  searching: false,
  q,
});
const search = (view: Partial<View>, q: string): CatalogPlace => ({
  view: { st: 'liked', kd: 'all', tg: [], nt: false, ...view },
  searching: true,
  q,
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

  it('«Без тегов» only without tags', () => {
    expect(readCatalogSearch({ notag: true })).toEqual({ notag: true });
    expect(readCatalogSearch({ notag: true, tag: ['a'] })).toEqual({
      tag: ['a'],
    });
  });
});

describe('the place of an address', () => {
  it('a bare address is the last list', () => {
    expect(toPlace({}, LAST)).toEqual({ view: LAST, searching: false, q: '' });
  });

  it('a list with its type, tags and a query waiting in the field', () => {
    expect(toPlace({ st: 'meh', tag: ['a'], q: 'мат' }, LAST)).toEqual(
      list({ st: 'meh', tg: ['a'] }, 'мат'),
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

  it('writes a place out in full: a bare address gets the last list', () => {
    expect(toSearch(toPlace({}, LAST))).toEqual({
      st: 'liked',
      kind: 'film',
      tag: ['x'],
    });
    expect(toSearch(list({ nt: true }, 'мат'))).toEqual({
      st: 'later',
      notag: true,
      q: 'мат',
    });
    // A list drops an empty waiting query; the search keeps it: it is the search's first page.
    expect(toSearch(list({}, ''))).toEqual({ st: 'later' });
    expect(toSearch(search({ kd: 'cartoon' }, ''))).toEqual({
      kind: 'cartoon',
      q: '',
    });
  });

  it('views are the same when they show the same', () => {
    expect(sameView(LAST, { ...LAST, tg: ['x'] })).toBe(true);
    expect(sameView(LAST, { ...LAST, tg: [] })).toBe(false);
    expect(sameView(LAST, { ...LAST, st: 'meh' })).toBe(false);
  });
});

describe('moves', () => {
  it('another list drops the tags and keeps the type and the waiting query', () => {
    const here = list({ kd: 'film', tg: ['a'] }, 'мат');
    expect(pickList(here, 'meh')).toEqual(list({ st: 'meh', kd: 'film' }, 'мат'));
    // The same list stays as it is.
    expect(pickList(here, 'later')).toBe(here);
    // From the search: the list, its query waiting in the field.
    expect(pickList(search({ tg: ['a'] }, 'мат'), 'later')).toEqual(
      list({}, 'мат'),
    );
  });

  it('a click on the field opens the search with the waiting query, without the tags', () => {
    expect(enterSearch(list({ kd: 'film', tg: ['a'] }, 'мат'))).toEqual(
      search({ st: 'later', kd: 'film' }, 'мат'),
    );
    const there = search({ tg: ['a'] }, 'мат');
    expect(enterSearch(there)).toBe(there);
  });

  it('typing opens the search; the tags go when the place changes', () => {
    // From a list.
    expect(withQuery(list({ tg: ['a'] }), 'м', true)).toEqual(
      search({ st: 'later' }, 'м'),
    );
    // Within the results they stay; between the first page and the results they go.
    expect(withQuery(search({ tg: ['a'] }, 'м'), 'ма', true)).toEqual(
      search({ tg: ['a'] }, 'ма'),
    );
    expect(withQuery(search({ tg: ['a'] }, ''), 'м', false)).toEqual(
      search({}, 'м'),
    );
    expect(withQuery(search({ tg: ['a'] }, 'м'), '', false)).toEqual(
      search({}, ''),
    );
  });

  it('clearing the waiting query keeps the list and its tags', () => {
    expect(withQuery(list({ tg: ['a'] }, 'мат'), '', false)).toEqual(
      list({ tg: ['a'] }),
    );
  });
});
