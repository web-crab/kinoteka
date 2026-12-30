import { describe, expect, it } from 'vitest';
import fixture from '../../backend/fixtures/catalog.json';
import {
  addTag,
  createTag,
  deleteTag,
  fix,
  leaveList,
  markSeen,
  moveTag,
  renameTag,
  setFollow,
  setStatus,
  tagNew,
  dropTag,
} from './catalog';
import { setKinopoiskKey } from './kinopoisk';
import { changesOf, replay, undo, type Changes } from './replay';
import { setRezka } from './rezka';
import type { Catalog, Recipe } from './types';

const earlier = '2026-12-19T12:00:00.000Z';
const at = '2026-12-20T12:00:00.000Z';
const later = '2026-12-21T12:00:00.000Z';

const catalog = (): Catalog => ({
  ...fix(structuredClone(fixture)),
  rezka: 'rezka.ag',
  kinopoisk: 'key',
});
const matrix = catalog().items[0]!;
const dune = { ...matrix, id: 'movie:438631', tmdb: 438631, title: 'Дюна' };

const after = (c: Catalog, ...recipes: Recipe[]) => {
  const next = structuredClone(c);
  for (const recipe of recipes) recipe(next);
  return next;
};

/** Правка, какой её вернёт диск: рецепта нет, есть то, что он изменил. */
const kept = (...recipes: Recipe[]): Recipe => {
  const changes = changesOf(catalog(), after(catalog(), ...recipes));
  return replay(JSON.parse(JSON.stringify(changes)) as Changes, at);
};

const itemOf = (c: Catalog, id: string) => c.items.find((i) => i.id === id);

/** Запись ушла из каталога: её убрали из списка и сняли все теги. */
const removed =
  (id: string): Recipe =>
  (c) => {
    c.items = c.items.filter((i) => i.id !== id);
  };

describe('a change read back from the device', () => {
  it.each<[string, Recipe]>([
    ['a mark', setStatus(matrix, 'dropped', 'film', at)],
    ['a new title', setStatus(dune, 'later', 'film', at)],
    ['a title removed', removed('movie:603')],
    ['a title with tags out of its list', leaveList('movie:603', 'liked')],
    ['a new tag on a title', addTag('movie:603', 'новый')],
    ['a new title with a tag only', tagNew(dune, 'новый', at)],
    ['a tag taken off', dropTag('movie:550', 'пересмотреть')],
    ['an empty tag', createTag('пустой')],
    ['a tag renamed', renameTag('с друзьями', 'вместе')],
    ['two tags made one', renameTag('пересмотреть', 'с друзьями')],
    ['a tag moved up', moveTag('однажды', 'пересмотреть')],
    ['a tag moved down', moveTag('пересмотреть', null)],
    ['a tag deleted', deleteTag('пересмотреть')],
    ['following off', setFollow(matrix, false, 'film', at)],
    ['a new title to follow', setFollow(dune, true, 'film', at)],
    ['news seen', markSeen('movie:603', '2026-12-20')],
    ['a mirror', setRezka('rezka.me')],
    ['no mirror', setRezka('')],
    ['a Kinopoisk key', setKinopoiskKey('new')],
    ['no Kinopoisk key', setKinopoiskKey('')],
    [
      'a field nobody here knows',
      (c) => {
        c.items[0]!.note = 'заметка';
        delete c.items[2]!.from;
      },
    ],
  ])('%s: does what its recipe did, and once', (_, recipe) => {
    const done = after(catalog(), recipe);
    expect(done).not.toEqual(catalog());
    expect(after(catalog(), kept(recipe))).toStrictEqual(done);
    expect(after(done, kept(recipe))).toStrictEqual(done);
  });

  it('keeps only what was touched', () => {
    const changed = after(catalog(), addTag('movie:603', 'с друзьями'));
    const changes = changesOf(catalog(), changed);
    expect(changes).toEqual({
      before: { items: [catalog().items[0]], tags: [] },
      after: { items: [changed.items[0]], tags: [] },
    });
  });
});

describe('over what another device did meanwhile', () => {
  const both = (theirs: Recipe[], ...mine: Recipe[]) =>
    after(catalog(), ...theirs, kept(...mine));

  it('the later mark stays', () => {
    const mine = setStatus(matrix, 'dropped', 'film', at);
    const marked = (when: string) =>
      itemOf(
        both([setStatus(matrix, 'watched', 'film', when)], mine),
        matrix.id,
      );
    expect(marked(later)).toMatchObject({ status: 'watched', updated: later });
    expect(marked(earlier)).toMatchObject({ status: 'dropped', updated: at });
  });

  it('a later mark leaves the rest of the change: only the mark has a time', () => {
    const c = both(
      [setStatus(matrix, 'watched', 'film', later)],
      setStatus(matrix, 'dropped', 'film', at),
      addTag('movie:603', 'мой'),
      (x) => void (x.items[0]!.seen = '2026-12-20'),
    );
    expect(itemOf(c, 'movie:603')).toMatchObject({
      status: 'watched',
      tags: ['пересмотреть', 'мой'],
      seen: '2026-12-20',
    });
  });

  it('a title added on both sides is one', () => {
    const c = both(
      [setStatus(dune, 'liked', 'film', earlier), addTag(dune.id, 'чужой')],
      setStatus(dune, 'later', 'film', at),
    );
    expect(c.items.filter((i) => i.id === dune.id)).toHaveLength(1);
    expect(itemOf(c, dune.id)).toMatchObject({
      status: 'later',
      tags: ['чужой'],
    });
  });

  it('a title removed there: a mark brings it back, a tag does not', () => {
    const gone = [removed('movie:603')];
    const marked = both(gone, setStatus(matrix, 'dropped', 'film', at));
    expect(itemOf(marked, 'movie:603')).toMatchObject({ status: 'dropped' });
    const tagged = both(gone, addTag('movie:603', 'мой'));
    expect(itemOf(tagged, 'movie:603')).toBeUndefined();
    expect(tagged.tags).toContain('мой');
  });

  it('a title removed here stays if it was marked there later', () => {
    const left = (when: string) =>
      itemOf(
        both([setStatus(matrix, 'watched', 'film', when)], removed(matrix.id)),
        matrix.id,
      );
    expect(left(later)).toMatchObject({ status: 'watched' });
    expect(left(earlier)).toBeUndefined();
  });

  it('the last tag taken off here: a title in no list stays if it got a list or a tag there', () => {
    const tagged = after(catalog(), tagNew(dune, 'мой', earlier));
    const off = replay(
      changesOf(tagged, after(tagged, dropTag(dune.id, 'мой'))),
      at,
    );
    const left = (...theirs: Recipe[]) =>
      itemOf(after(tagged, ...theirs, off), dune.id);
    expect(left()).toBeUndefined();
    expect(left(addTag(dune.id, 'чужой'))).toMatchObject({ tags: ['чужой'] });
    expect(left(setStatus(dune, 'liked', 'film', earlier))).toMatchObject({
      status: 'liked',
      tags: [],
    });
  });

  it('a new title tagged here keeps the kind, the list and the dates it got there', () => {
    const c = both(
      [setStatus(dune, 'liked', 'cartoon', earlier)],
      tagNew(dune, 'мой', at),
    );
    expect(itemOf(c, dune.id)).toEqual({
      ...dune,
      kind: 'cartoon',
      status: 'liked',
      tags: ['мой'],
      added: earlier,
      updated: earlier,
    });
  });

  it('a title removed here keeps the tag it got there, in no list', () => {
    const c = both([addTag(matrix.id, 'чужой')], removed(matrix.id));
    expect(itemOf(c, matrix.id)).toMatchObject({ tags: ['чужой'] });
    expect(itemOf(c, matrix.id)).not.toHaveProperty('status');
  });

  it('out of its list here, its last tag taken off there: nothing holds the title', () => {
    const c = both(
      [dropTag('movie:603', 'пересмотреть')],
      leaveList('movie:603', 'liked'),
    );
    expect(itemOf(c, 'movie:603')).toBeUndefined();
  });

  it('a mark already seen here is not a later one, even by a wrong clock', () => {
    const seen = after(catalog(), setStatus(matrix, 'watched', 'film', later));
    const again = (mine: Recipe) =>
      itemOf(
        after(seen, replay(changesOf(seen, after(seen, mine)), at)),
        matrix.id,
      );
    const mark = setStatus(matrix, 'dropped', 'film', at);
    expect(again(mark)).toMatchObject({ status: 'dropped' });
    expect(again(removed(matrix.id))).toBeUndefined();
  });

  it('tags of a title: put on and taken off here and there', () => {
    const c = both(
      [dropTag('movie:550', 'пересмотреть'), addTag('movie:550', 'чужой')],
      dropTag('movie:550', 'с друзьями'),
      addTag('movie:550', 'мой'),
    );
    expect(itemOf(c, 'movie:550')!.tags).toEqual(['чужой', 'мой']);
  });

  it.each<[string, Recipe, Recipe, string[]]>([
    [
      'added there, moved here',
      createTag('чужой'),
      moveTag('однажды', 'пересмотреть'),
      ['однажды', 'пересмотреть', 'с друзьями', 'чужой'],
    ],
    [
      'moved there, added here',
      moveTag('однажды', 'пересмотреть'),
      createTag('мой'),
      ['однажды', 'пересмотреть', 'с друзьями', 'мой'],
    ],
    [
      'deleted there, added here',
      deleteTag('однажды'),
      createTag('мой'),
      ['пересмотреть', 'с друзьями', 'мой'],
    ],
    [
      'deleted there, moved here',
      deleteTag('с друзьями'),
      moveTag('однажды', 'пересмотреть'),
      ['однажды', 'пересмотреть'],
    ],
    [
      'added there, renamed here',
      createTag('чужой'),
      renameTag('с друзьями', 'вместе'),
      ['пересмотреть', 'вместе', 'однажды', 'чужой'],
    ],
  ])('the tags: %s', (_, theirs, mine, tags) => {
    expect(both([theirs], mine).tags).toEqual(tags);
  });
});

describe('a change taken back', () => {
  /** Без порядка записей: вернувшаяся встаёт в конец, списки сортируют сами. */
  const sorted = (c: Catalog) => ({
    ...c,
    items: [...c.items].sort((a, b) => a.id.localeCompare(b.id)),
  });
  // Запись без списка держит только тег: с ним она и уходит. Даты у старых записей бывает нет.
  const alone: Recipe = (c) => {
    c.items.push({ ...dune, status: undefined, tags: ['с друзьями'] });
    delete c.items.at(-1)!.updated;
  };
  it.each<[string, Recipe]>([
    ['a tag deleted', deleteTag('с друзьями')],
    ['two tags made one', renameTag('с друзьями', 'пересмотреть')],
  ])(
    '%s: the catalog is as it was, titles held by the tag too',
    (_, recipe) => {
      const before = after(catalog(), alone);
      const done = after(before, recipe);
      expect(sorted(after(done, undo(before, done, at)))).toEqual(
        sorted(before),
      );
    },
  );

  it('what was done since stays', () => {
    const done = after(catalog(), deleteTag('с друзьями'));
    const c = after(
      done,
      addTag('movie:550', 'новый'),
      setStatus(matrix, 'watched', 'film', later),
      undo(catalog(), done, at),
    );
    expect(itemOf(c, 'movie:550')!.tags).toEqual(
      expect.arrayContaining(['с друзьями', 'новый', 'пересмотреть']),
    );
    expect(itemOf(c, matrix.id)).toMatchObject({ status: 'watched' });
  });
});
