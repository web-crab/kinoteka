import { describe, expect, it } from 'vitest';
import {
  kindOf,
  orderOf,
  readFind,
  readKind,
  readList,
  readPerson,
  readSimilar,
  readTop,
  refineOf,
  unfolds,
  withKind,
  withRefine,
  withUnseen,
} from './place';

describe('a list in the address', () => {
  it('keeps its type, filters and order and drops the rest', () => {
    // Жанр может остаться в старом адресе: такого фильтра нет.
    const s = readList({
      ...{ kind: 'film', by: 'score', tone: 'light', year: 'new', best: true },
      ...{ genre: 'Comedy', len: 'nope', q: 'мат' },
    });
    expect(s).toStrictEqual({
      kind: 'film',
      by: 'score',
      tone: 'light',
      year: 'new',
      best: true,
    });
    expect(kindOf(s)).toBe('film');
    expect(orderOf(s)).toBe('score');
    expect(refineOf(s)).toEqual({ tone: 'light', year: 'new', best: true });
  });

  it('nothing chosen writes nothing', () => {
    // «Всё» — не тип, а «Недавние» — не порядок: в адресе это их отсутствие.
    expect(readList({ kind: 'all', by: 'recent' })).toStrictEqual({});
    expect(readList({ kind: 'movie', by: 'name' })).toStrictEqual({});
    expect(kindOf({})).toBe('all');
    expect(orderOf({})).toBe('recent');
  });

  it('keeps only the filters its type has', () => {
    // «Эпоха» есть у фильмов и мультфильмов.
    const raw = { tone: 'light', year: 'old', vol: 'mini', ended: true };
    expect(readList({ ...raw, kind: 'series' })).toStrictEqual({
      kind: 'series',
      tone: 'light',
      vol: 'mini',
      ended: true,
    });
    expect(readList(raw)).toStrictEqual({ tone: 'light' });
  });

  it('another type opens with no filters, in the same order; the open one keeps its own', () => {
    const films = readList({ kind: 'film', by: 'score', year: 'mid' });
    expect(withKind(films, 'series')).toStrictEqual({
      kind: 'series',
      by: 'score',
    });
    expect(withKind(films, 'all')).toStrictEqual({ by: 'score' });
    expect(withKind(films, 'film')).toBe(films);
  });

  it('other filters keep the type and the order, another order keeps the filters', () => {
    const films = readList({ kind: 'film', by: 'score', year: 'mid' });
    expect(withRefine(films, { best: true })).toStrictEqual({
      kind: 'film',
      by: 'score',
      best: true,
    });
    expect(withRefine(films, refineOf(films), 'recent')).toStrictEqual({
      kind: 'film',
      year: 'mid',
    });
  });
});

it('the search in the address: its query is always text, an empty one is none', () => {
  expect(readFind({ q: 'мат', kind: 'film', by: 'year' })).toStrictEqual({
    q: 'мат',
    kind: 'film',
  });
  // Запрос из цифр приходит разобранным, числом.
  expect(readFind({ q: 42 })).toStrictEqual({ q: '42' });
  expect(readFind({ q: '', all: 'x' })).toStrictEqual({});
  expect(readFind({ q: 'а', all: true })).toStrictEqual({ q: 'а', all: true });
});

it('the type alone, for a top', () => {
  expect(readKind({ kind: 'cartoon', by: 'year' })).toStrictEqual({
    kind: 'cartoon',
  });
  expect(readKind({ kind: 'person' })).toStrictEqual({});
});

describe('unfolds', () => {
  it('is true only for own titles unfolded or folded in the same search', () => {
    const folded = { at: 'search', search: { q: 'мат' } } as const;
    const open = { at: 'search', search: { q: 'мат', all: true } } as const;
    expect(unfolds(folded, open)).toBe(true);
    expect(unfolds(open, folded)).toBe(true);
    expect(unfolds(open, { at: 'search', search: { q: 'матр' } })).toBe(false);
    expect(
      unfolds(folded, { at: 'search', search: { q: 'мат', kind: 'film' } }),
    ).toBe(false);
    expect(unfolds({ at: 'home' }, folded)).toBe(false);
  });
});

describe('the top in the address', () => {
  it('is a list without «Признан», as all of it is, and without «Лучшие», as they come first anyway', () => {
    expect(
      readTop({
        kind: 'film',
        tone: 'light',
        year: 'old',
        best: true,
        by: 'year',
      }),
    ).toStrictEqual({ kind: 'film', tone: 'light', year: 'old', by: 'year' });
    expect(readTop({ best: true, by: 'score' })).toStrictEqual({});
  });

  it('«Не видел» stays with another type, filter and order, and a list knows nothing of it', () => {
    const unseen = readTop({ kind: 'film', year: 'old', unseen: true });
    expect(unseen).toStrictEqual({ kind: 'film', year: 'old', unseen: true });
    expect(readTop({ unseen: 'yes' })).toStrictEqual({});
    expect(readList({ kind: 'film', unseen: true })).toStrictEqual({
      kind: 'film',
    });
    expect(withKind(unseen, 'series')).toStrictEqual({
      kind: 'series',
      unseen: true,
    });
    expect(withRefine(unseen, {}, 'year')).toStrictEqual({
      kind: 'film',
      by: 'year',
      unseen: true,
    });
    expect(withUnseen(unseen, false)).toStrictEqual({
      kind: 'film',
      year: 'old',
    });
    expect(withUnseen({ by: 'year' }, true)).toStrictEqual({
      by: 'year',
      unseen: true,
    });
  });
});

describe('the page of similar titles in the address', () => {
  it('keeps an order and the filters any type has, and drops the rest', () => {
    const raw = { kind: 'film', by: 'score', year: '00s', best: true };
    expect(readSimilar({ ...raw, len: 'nope', q: 'мат' })).toStrictEqual({
      by: 'score',
      year: '00s',
      best: true,
    });
    expect(readSimilar({ by: 'recent', vol: 'mini' })).toStrictEqual({
      vol: 'mini',
    });
  });
});

describe('a person in the address', () => {
  it('keeps the profession, the type, the order and the filters', () => {
    const raw = { tab: 'Directing', kind: 'film', by: 'year', year: 'old' };
    expect(readPerson({ ...raw, len: 'nope', q: 'мат' })).toStrictEqual(raw);
  });
  it('the best first is the order it comes in', () => {
    expect(readPerson({ by: 'score', tab: '' })).toStrictEqual({});
  });
});
