import { describe, expect, it } from 'vitest';
import {
  listOf,
  pickHome,
  pickKind,
  pickList,
  pickTag,
  pickTop,
  pickWait,
  readCatalogSearch,
  sameView,
  tagOf,
  searchFor,
  toPlace,
  toSearch,
  withCatalog,
  type CatalogPlace,
} from './place';
import { NO_REFINE } from './refine';
import type { KindFilter, View } from './types';

const LAST: View = { st: 'liked', kd: 'film' };

/** Список; с тегом — список тега поверх него. */
const list = (view: Partial<View>, tag?: string): CatalogPlace => ({
  view: { st: 'later', kd: 'all', ...view },
  searching: false,
  q: '',
  ...(tag !== undefined && { tag }),
});
const search = (view: Partial<View>, q: string): CatalogPlace => ({
  view: { st: 'liked', kd: 'all', ...view },
  searching: true,
  q,
});
/** Топ: его тип — тип каталога. */
const top = (kind: KindFilter, view: Partial<View> = {}): CatalogPlace => ({
  view: { st: 'liked', ...view, kd: kind },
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
    ).toEqual({ st: 'liked', kind: 'film', tag: ['a'], q: 'мат' });
    // «Всё» — не тип: в адресе это отсутствие типа.
    expect(readCatalogSearch({ st: 'nope', kind: 'all', tag: 'x' })).toEqual(
      {},
    );
    // Запрос из цифр приходит разобранным, числом.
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
    // Вид записи TMDB — не тип.
    expect(readCatalogSearch({ top: 'movie' })).toEqual({});
    expect(readCatalogSearch({ top: true })).toEqual({});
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

  it('a list with its type; a list has no query', () => {
    expect(toPlace({ st: 'watched', kind: 'film', q: 'мат' }, LAST)).toEqual(
      list({ st: 'watched', kd: 'film' }),
    );
    // Один тип, без списка, показывает первый список.
    expect(toPlace({ kind: 'series' }, LAST)).toEqual(list({ kd: 'series' }));
  });

  it('a tag is a list of its own, whatever list the address names with it: the last list stays under it', () => {
    expect(toPlace({ tag: ['a'], kind: 'film' }, LAST)).toEqual(
      list({ st: 'liked', kd: 'film' }, 'a'),
    );
    // Адрес времён, когда теги сужали список.
    expect(toPlace({ st: 'watched', tag: ['a'] }, LAST)).toEqual(
      list({ st: 'liked' }, 'a'),
    );
  });

  it('a query without a list is the search, an empty one its first page; it has no tag', () => {
    expect(toPlace({ q: 'мат', kind: 'film', tag: ['a'] }, LAST)).toEqual(
      search({ kd: 'film' }, 'мат'),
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
    expect(toSearch(top('series'))).toEqual({ top: 'series' });
  });

  it("the list on screen: none on the search, in the top and in a tag's list", () => {
    expect(listOf(list({ st: 'watched' }))).toBe('watched');
    expect(listOf(list({ st: 'watched' }, 'a'))).toBeNull();
    expect(listOf(search({}, 'мат'))).toBeNull();
    expect(listOf(top('film'))).toBeNull();
  });

  it('writes a place out in full', () => {
    expect(toSearch(list(LAST))).toEqual({ st: 'liked', kind: 'film' });
    // Список тега: тег, а списка нет.
    expect(toSearch(list({ kd: 'film' }, 'x'))).toEqual({
      kind: 'film',
      tag: ['x'],
    });
    // Пустой запрос — первая страница поиска.
    expect(toSearch(search({ kd: 'cartoon' }, ''))).toEqual({
      kind: 'cartoon',
      q: '',
    });
  });

  it('views are the same when they show the same', () => {
    expect(sameView(LAST, { ...LAST })).toBe(true);
    expect(sameView(LAST, { ...LAST, st: 'watched' })).toBe(false);
    expect(sameView(LAST, { ...LAST, kd: 'all' })).toBe(false);
  });
});

describe('the filters and the order in the address', () => {
  it('a list of a type keeps its filters and its order; nothing chosen writes nothing', () => {
    // Жанр может остаться в старом адресе: такого фильтра нет.
    const s = readCatalogSearch({
      st: 'later',
      kind: 'film',
      by: 'score',
      tone: 'light',
      genre: 'Comedy',
      year: 'new',
      best: true,
      len: 'nope',
    });
    expect(s).toEqual({
      st: 'later',
      kind: 'film',
      by: 'score',
      tone: 'light',
      year: 'new',
      best: true,
    });
    const place = toPlace(s, LAST);
    expect(place).toEqual({
      ...list({ kd: 'film' }),
      refine: { tone: 'light', year: 'new', best: true },
      order: 'score',
    });
    expect(toSearch(place)).toEqual(s);
    expect(toPlace({ st: 'later' }, LAST)).toEqual(list({}));
  });

  it('an address keeps only the filters its type has, and an order it knows', () => {
    // «Эпоха» есть у фильмов и мультфильмов.
    const raw = {
      st: 'later',
      by: 'year',
      tone: 'light',
      year: 'old',
      vol: 'mini',
      ended: true,
    };
    const ofSeries = readCatalogSearch({ ...raw, kind: 'series' });
    expect(ofSeries).toStrictEqual({
      st: 'later',
      kind: 'series',
      by: 'year',
      tone: 'light',
      vol: 'mini',
      ended: true,
    });
    expect(toPlace(ofSeries, LAST)).toEqual({
      ...list({ kd: 'series' }),
      refine: { tone: 'light', vol: 'mini', ended: true },
      order: 'year',
    });
    // Все типы сразу: тон (и «Признан»); порядок есть у любого списка.
    expect(readCatalogSearch(raw)).toStrictEqual({
      st: 'later',
      by: 'year',
      tone: 'light',
    });
    expect(readCatalogSearch({ st: 'later', by: 'name' })).toStrictEqual({
      st: 'later',
    });
  });

  it('another type opens with no filters, in the same order; the open one keeps its own', () => {
    const films: CatalogPlace = {
      ...list({ kd: 'film' }),
      refine: { tone: 'tense', year: 'mid', best: true },
      order: 'score',
    };
    const as = (kd: KindFilter) => toSearch(pickKind(films, kd));
    expect(as('series')).toStrictEqual({
      st: 'later',
      kind: 'series',
      by: 'score',
    });
    expect(as('all')).toStrictEqual({ st: 'later', by: 'score' });
    expect(pickKind(films, 'film')).toEqual(films);
  });

  it('an order without a list is still the home page, which has none', () => {
    expect(toPlace({ by: 'year' }, LAST)).toEqual({
      view: LAST,
      searching: false,
      q: '',
      home: true,
    });
  });

  it("from the home page a tag's list and a list", () => {
    const home = toPlace({}, { st: 'liked', kd: 'all' });
    expect(pickTag(home, 'a')).toEqual(list({ st: 'liked' }, 'a'));
    expect(pickList(home, 'later')).toEqual(list({}));
  });

  it('the search and the top have none of them', () => {
    expect(toPlace({ q: 'м', by: 'year', best: true }, LAST)).toEqual(
      search({ st: 'liked' }, 'м'),
    );
    expect(toPlace({ top: 'film', by: 'year' }, LAST)).toEqual(
      top('film', LAST),
    );
    expect(
      searchFor({ ...list({}), order: 'year', refine: NO_REFINE }, 'м'),
    ).toEqual(search({ st: 'later' }, 'м'));
  });
});

describe('moves', () => {
  it('another list keeps the type, the filters and the order', () => {
    const here: CatalogPlace = {
      ...list({ kd: 'film' }),
      refine: { best: true },
      order: 'score',
    };
    expect(pickList(here, 'watched')).toEqual({
      ...here,
      view: { ...here.view, st: 'watched' },
    });
    // Тот же список остаётся как есть.
    expect(pickList(list({}), 'later')).toEqual(list({}));
    // Из поиска: список, без запроса.
    expect(pickList(search({}, 'мат'), 'later')).toEqual(list({}));
    // Из топа: список, даже тот, что под ним, с типом топа.
    expect(pickList(top('film', { st: 'later' }), 'later')).toEqual(
      list({ kd: 'film' }),
    );
  });

  it('a tag is a list of its own, one at a time, with the type, the filters and the order', () => {
    const here: CatalogPlace = {
      ...list({ kd: 'film' }),
      refine: { best: true },
      order: 'score',
    };
    const tagged = pickTag(here, 'a');
    expect(tagged).toEqual({ ...here, tag: 'a' });
    expect(listOf(tagged)).toBeNull();
    expect(tagOf(tagged)).toBe('a');
    expect(tagOf(here)).toBeNull();
    // Другой тег встаёт на его место; список с него уводит.
    expect(pickTag(tagged, 'b')).toEqual({ ...here, tag: 'b' });
    expect(pickList(tagged, 'watched')).toEqual({
      ...here,
      view: { ...here.view, st: 'watched' },
    });
    // Из поиска: список тега, без запроса.
    expect(pickTag(search({}, 'м'), 'a')).toEqual(list({ st: 'liked' }, 'a'));
  });

  it("the type is one for the lists, the search and the top: a top's type is the catalog's", () => {
    // Топ уводит и со списка тега: список под ним остаётся.
    expect(pickTop(list({ kd: 'film' }, 'a'), 'series')).toEqual(
      top('series', { st: 'later' }),
    );
    expect(pickTop(top('series'), 'cartoon')).toEqual(top('cartoon'));
    expect(searchFor(top('series'), '')).toEqual(search({ kd: 'series' }, ''));
  });

  it("another type of the same place: a list, a tag's list, the search, a top", () => {
    expect(pickKind(list({ st: 'watched' }), 'film')).toEqual(
      list({ st: 'watched', kd: 'film' }),
    );
    expect(pickKind(list({}, 'a'), 'series')).toEqual(
      list({ kd: 'series' }, 'a'),
    );
    expect(pickKind(search({}, 'мат'), 'cartoon')).toEqual(
      search({ kd: 'cartoon' }, 'мат'),
    );
    expect(pickKind(top('film'), 'series')).toEqual(top('series'));
  });

  it("a query opens the search, of the place's type; a tag's list is left", () => {
    expect(searchFor(list({ kd: 'film' }, 'a'), 'мат')).toEqual(
      search({ st: 'later', kd: 'film' }, 'мат'),
    );
    expect(searchFor(search({}, 'м'), 'ма')).toEqual(search({}, 'ма'));
  });

  it("the catalog's part of an address replaces its own, a window's part stays", () => {
    expect(
      withCatalog(
        {
          sort: 'new',
          st: 'liked',
          tag: ['a'],
          q: 'x',
          top: 'series',
          by: 'year',
          year: 'old',
          tone: 'light',
          len: 'short',
          ep: 'short',
          vol: 'mini',
          best: true,
          ended: true,
        },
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
    expect(pickHome(list({ st: 'watched', kd: 'film' }, 'a'))).toEqual({
      view: { st: 'watched', kd: 'film' },
      searching: false,
      q: '',
      home: true,
    });
    expect(pickHome(search({}, 'мат')).home).toBe(true);
    expect(pickHome(search({}, 'мат')).searching).toBe(false);
    expect(pickHome(top('film')).top).toBeUndefined();
  });

  it('a list from it is of the last type', () => {
    expect(pickList(home, 'liked')).toEqual({
      view: { st: 'liked', kd: 'film' },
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

describe('the waiting list', () => {
  const wait: CatalogPlace = {
    view: LAST,
    searching: false,
    q: '',
    wait: true,
  };

  it('is `wait` in the address, however it was typed', () => {
    for (const raw of [1, true, '1', 'true']) {
      expect(readCatalogSearch({ wait: raw })).toStrictEqual({ wait: true });
    }
    for (const raw of [0, false, '', 'yes']) {
      expect(readCatalogSearch({ wait: raw })).toStrictEqual({});
    }
  });

  it('is a place over the last list; only the top wins over it', () => {
    expect(toPlace({ wait: true }, LAST)).toEqual(wait);
    expect(
      toPlace({ wait: true, st: 'watched', q: 'мат', by: 'year' }, LAST),
    ).toEqual(wait);
    expect(toPlace({ wait: true, top: 'film' }, LAST)).toEqual(
      top('film', LAST),
    );
  });

  it('is written as `wait` alone', () => {
    const from = list({ st: 'watched', kd: 'film' }, 'a');
    expect(pickWait(from)).toEqual({
      view: { st: 'watched', kd: 'film' },
      searching: false,
      q: '',
      wait: true,
    });
    expect(toSearch(pickWait(from))).toStrictEqual({ wait: true });
  });

  it('leaves the address with the rest of the catalog', () => {
    expect(withCatalog({ wait: 1, sort: 'x' }, { st: 'later' })).toStrictEqual({
      sort: 'x',
      st: 'later',
    });
  });

  it('is not a list: no list, no tag, and a list from it has no filters or order', () => {
    expect(listOf(wait)).toBeNull();
    expect(tagOf(wait)).toBeNull();
    const chosen: CatalogPlace = {
      ...wait,
      refine: { best: true },
      order: 'score',
    };
    expect(pickList(chosen, 'liked')).toEqual({
      view: { st: 'liked', kd: 'film' },
      searching: false,
      q: '',
    });
    expect(pickTag(chosen, 'a')).toEqual(
      list({ st: 'liked', kd: 'film' }, 'a'),
    );
  });

  it('stays under another type; the top, the home page and the search leave it', () => {
    expect(pickKind(wait, 'series')).toEqual({
      ...wait,
      view: { st: 'liked', kd: 'series' },
    });
    expect(pickTop(wait, 'all').wait).toBeUndefined();
    expect(pickHome(wait).wait).toBeUndefined();
    expect(searchFor(wait, 'м').wait).toBeUndefined();
  });
});
