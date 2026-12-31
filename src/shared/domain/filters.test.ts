import { describe, expect, it } from 'vitest';
import fixture from '../../backend/fixtures/catalog.json';
import { fix } from './catalog';
import {
  countByStatus,
  searchCatalog,
  tagLabel,
  tagLists,
  visibleItems,
} from './filters';
import type { Item } from './types';

const c = fix(fixture);
const items = c.items;

describe('sections', () => {
  it('counts every title of each list', () => {
    // Счётчик списка — весь список: ни тип, ни теги его не меняют.
    expect(countByStatus(items)).toEqual({
      later: 3,
      liked: 3,
      watched: 2,
      dropped: 1,
    });
  });

  it('shows the titles of a list, newest first', () => {
    expect(visibleItems(c, { status: 'liked' }).map((i) => i.id)).toEqual([
      'movie:603',
      'movie:550',
      'tv:94605',
    ]);
  });

  it('a tag is a list of its own: its titles of every list, newest first', () => {
    const list = { status: null, tag: 'с друзьями' };
    expect(visibleItems(c, list).map((i) => i.id)).toEqual([
      'movie:550',
      'movie:129',
    ]);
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

  it("a tag's list holds the titles that are in no list too; the lists do not", () => {
    const loose = { ...items[0]!, id: 'movie:1', status: undefined };
    const all = { ...c, items: [...items, loose] };
    expect(tagLists(all)[0]).toEqual({ tag: 'пересмотреть', count: 3 });
    const tagged = visibleItems(all, { status: null, tag: 'пересмотреть' });
    expect(tagged).toContain(loose);
    expect(countByStatus(all.items)).toEqual(countByStatus(items));
  });

  it('a title without updated goes by the date it was added', () => {
    const newer = fix(structuredClone(fixture));
    newer.items.find((i) => i.id === 'movie:4935')!.added =
      '2027-01-01T00:00:00.000Z';
    const first = (from: typeof c) =>
      visibleItems(from, { status: 'later' })[0]!.id;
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

  it('the closest title first: the whole title, its start, the start of a word, inside a word, a tag', () => {
    const own = (
      id: string,
      title: string,
      more: Partial<Item> = {},
    ): Item => ({
      ...items[0]!,
      id,
      title,
      orig: '',
      tags: [],
      ...more,
    });
    const list = [
      own('tag', 'Амели', { tags: ['городские'] }),
      own('inside', 'Пригород'),
      own('word', 'Тёмный город'),
      own('start', 'Город грехов'),
      own('orig', 'Метрополис', { orig: 'Город' }),
      own('start2', 'Город бога'),
      own('whole', 'Город'),
    ];
    expect(searchCatalog(list, 'город', 'all').map((i) => i.id)).toEqual([
      'orig',
      'whole',
      'start',
      'start2',
      'word',
      'inside',
      'tag',
    ]);
  });

  it('each word on its own: punctuation, ё and the words between them do not matter', () => {
    const own = (id: string, title: string, orig = ''): Item => ({
      ...items[0]!,
      id,
      title,
      orig,
      tags: ['с друзьями'],
    });
    const list = [
      own('middle', 'Звёздные войны: Эпизод 5 – Империя наносит ответный удар'),
      own('sequel', 'Матрица: Революция', 'The Matrix Revolutions'),
      own('dash', 'Человек-паук', "Spider-Man: Don't"),
    ];
    const found = (q: string) => searchCatalog(list, q, 'all').map((i) => i.id);
    expect(found('матрица рев')).toEqual(['sequel']);
    expect(found('рев матрица')).toEqual(['sequel']);
    expect(found('звездные империя')).toEqual(['middle']);
    expect(found('войны эпизод 5')).toEqual(['middle']);
    expect(found('человек паук')).toEqual(['dash']);
    expect(found('spider man dont')).toEqual(['dash']);
    // Слово запроса начинает слово названия или тега: буквы в середине нашли бы лишнее.
    expect(found('матрица друз')).toEqual(['sequel']);
    expect(found('матрица ция')).toEqual([]);
    expect(found('матрица дюна')).toEqual([]);
    expect(found(' : ')).toEqual([]);
  });

  it('a year at the end: the titles of that year first, then what the whole query finds', () => {
    const dune = (id: string, title: string, year: string): Item => ({
      ...items[0]!,
      id,
      title,
      year,
      orig: '',
      tags: [],
    });
    const list = [
      dune('new', 'Дюна', '2021'),
      dune('title', 'После Дюна 1984', '2010'),
      dune('old', 'Дюна', '1984'),
    ];
    expect(searchCatalog(list, 'дюна 1984', 'all').map((i) => i.id)).toEqual([
      'old',
      'title',
    ]);
  });
});
