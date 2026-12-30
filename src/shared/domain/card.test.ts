import { describe, expect, it } from 'vitest';
import { fakeMemoryFile } from '../../backend/fakeMemory';
import { readMemory } from '../memory/memory';
import { toAwards } from './awards';
import { isSeen, toCard } from './card';
import type { Item, Status } from './types';
import type { CardNews } from '../follow/text';

// Память фейкового бэкенда, как её видят тесты приложения.
const memory = readMemory(fakeMemoryFile())!;

const item = (tmdb: number, over: Partial<Item> = {}): Item => ({
  id: `${over.media ?? 'movie'}:${tmdb}`,
  tmdb,
  media: 'movie',
  kind: 'film',
  title: '',
  orig: '',
  year: '1999',
  poster: '',
  ...over,
});

const MATRIX = item(603);
const ARCANE = item(94605, { media: 'tv', kind: 'animseries', year: '2021' });

describe('toCard', () => {
  it('a film: its year and minutes, its genres, the score, the top of its type, the Oscars with their text', () => {
    expect(toCard(MATRIX, memory)).toEqual({
      item: MATRIX,
      line: '1999, 2 ч 16 мин',
      genreLine: 'Фантастика',
      years: '1999',
      genres: 'фантастика, боевик',
      rating: 8.7,
      top: 118,
      topKind: 'film',
      awards: toAwards(memory.awards(MATRIX)),
      more: '2 ч 16 мин',
      status: undefined,
      imdbKind: false,
      facts: {
        year: 1999,
        genres: ['Action', 'Sci-Fi'],
        runtime: 136,
        seasons: 0,
        episodes: 0,
        ended: undefined,
      },
    });
  });

  it('a series: its years, seasons and episodes short on the card, in words for the window; its Emmys', () => {
    expect(toCard(ARCANE, memory)).toMatchObject({
      line: '2021–2024, 18 серий',
      genreLine: 'Приключения',
      years: '2021–2024',
      genres: 'приключения, боевик',
      top: 3,
      awards: { won: true, count: 8, text: 'Эмми 8' },
      more: '2 сезона, 18 серий',
    });
  });

  it('two genres at most, the most telling; the filters keep them all', () => {
    const genres = ['Action', 'Drama', 'Sci-Fi'];
    const card = toCard(MATRIX, {
      ...memory,
      title: () => ({ id: 603, score10: 87, genres, runtime: 136 }),
    });
    expect(card.genres).toBe('фантастика, боевик');
    expect(card.facts.genres).toEqual(genres);
  });

  it("the top of the list in place of its type: «Всё» numbers its own; a top's record has IMDb's type", () => {
    const spirited = item(129, { kind: 'cartoon' });
    expect(toCard(spirited, memory)).toMatchObject({
      top: 11,
      topKind: 'cartoon',
      imdbKind: false,
    });
    expect(toCard(spirited, memory, { top: 'all' })).toMatchObject({
      top: 43,
      topKind: 'all',
      imdbKind: true,
    });
  });

  it("a type TMDB's genres gave other than IMDb's: the place in the other top of the same kind on TMDB", () => {
    // Тип записи — по TMDB (жанр 16), топов — по IMDb (Animation): они могут расходиться.
    expect(toCard(item(129, { kind: 'film' }), memory)).toMatchObject({
      top: 11,
      topKind: 'cartoon',
    });
    expect(toCard({ ...MATRIX, kind: 'cartoon' }, memory)).toMatchObject({
      top: 118,
      topKind: 'film',
    });
    expect(toCard({ ...ARCANE, kind: 'series' }, memory)).toMatchObject({
      top: 3,
      topKind: 'animseries',
    });
  });

  it('a title the memory does not hold: «—» (null); no memory: no score at all', () => {
    const none = {
      line: '1999',
      genreLine: '',
      years: '1999',
      genres: '',
      top: null,
      topKind: null,
      awards: null,
      more: '',
    };
    expect(toCard(item(55931), memory)).toMatchObject({
      rating: null,
      ...none,
    });
    expect(toCard(MATRIX, null)).toMatchObject({ rating: undefined, ...none });
  });
});

it("a series' minutes are an episode's: the filters read them, the card never shows them as its length", () => {
  const shown = (card: { line: string; more: string }) => card.line + card.more;
  // «Во все тяжкие» из фикстур: серия — 45 минут.
  const series = item(1396, { media: 'tv', kind: 'series', year: '2008' });
  const card = toCard(series, memory);
  expect(card.facts).toMatchObject({ runtime: 45, seasons: 5, episodes: 62 });
  expect(shown(card)).not.toContain('мин');
  // Сезоны неизвестны: минуты на их место всё равно не встают.
  const bare = toCard(series, {
    ...memory,
    title: () => ({ id: 1, score10: 80, genres: [], runtime: 45, ended: null }),
  });
  expect(bare.facts.runtime).toBe(45);
  expect(shown(bare)).not.toContain('мин');
});

describe('the same card', () => {
  it('for the same title, memory, place and list; another of any of them makes a new one', () => {
    const card = toCard(MATRIX, memory, { top: 'all', status: 'liked' });
    expect(toCard(MATRIX, memory, { top: 'all', status: 'liked' })).toBe(card);
    expect(toCard(MATRIX, memory, { top: 'all', status: 'later' }).status).toBe(
      'later',
    );
    expect(toCard(MATRIX, memory, { status: 'later' }).top).toBe(118);
    expect(toCard(MATRIX, null, { status: 'later' }).rating).toBeUndefined();
    // Страниц под открытой несколько: своя карточка у каждой, сколько бы другие ни собирали.
    expect(toCard(MATRIX, null, { top: 'film' })).toBe(
      (toCard(MATRIX, null), toCard(MATRIX, null, { top: 'film' })),
    );
    expect(toCard({ ...MATRIX }, null, { status: 'later' })).not.toBe(
      toCard(MATRIX, null, { status: 'later' }),
    );
  });
});

it('seen is a title of any list but «Напотом», until there is news of it', () => {
  const seen = (status?: Status | null) =>
    isSeen(toCard(MATRIX, memory, { status }));
  expect(seen('watched')).toBe(true);
  expect(seen('liked')).toBe(true);
  expect(seen('dropped')).toBe(true);
  expect(seen('later')).toBe(false);
  expect(seen(null)).toBe(false);
  expect(seen()).toBe(false);
  const news: CardNews = { badge: 'Новая серия', line: '', day: '' };
  expect(isSeen({ ...toCard(MATRIX, memory, { status: 'liked' }), news })).toBe(
    false,
  );
});
