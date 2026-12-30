import { describe, expect, it } from 'vitest';
import {
  itemOf,
  addTag,
  allTags,
  cleanTag,
  createTag,
  commitMessage,
  deleteTag,
  fix,
  kindOf,
  leaveList,
  returnTag,
  returnToList,
  markSeen,
  moveTag,
  renameTag,
  setFollow,
  setStatus,
  tagNew,
  dropTag,
} from './catalog';
import type { Catalog, Item } from './types';

const matrix: Item = {
  id: 'movie:603',
  tmdb: 603,
  media: 'movie',
  kind: 'film',
  title: 'Матрица',
  orig: 'The Matrix',
  year: '1999',
  poster: '/matrix.jpg',
  overview: 'Хакер Нео узнаёт правду.',
};
const arcane: Item = {
  id: 'tv:94605',
  tmdb: 94605,
  media: 'tv',
  kind: 'animseries',
  title: 'Аркейн',
  orig: 'Arcane',
  year: '2021',
  poster: '',
};
const now = '2026-12-16T10:00:00.000Z';

describe('fix', () => {
  it('fills a missing or broken catalog', () => {
    expect(fix({})).toEqual({ items: [], tags: [] });
    expect(fix(null)).toEqual({ items: [], tags: [] });
    expect(fix({ items: 'x', tags: 5 })).toEqual({ items: [], tags: [] });
  });

  it('drops the search queries an older site kept in the file; other fields stay', () => {
    expect(fix({ items: [], tags: [], searches: ['дюна'], x: 1 })).toEqual({
      items: [],
      tags: [],
      x: 1,
    });
  });

  it('turns series saved as cartoon into animseries, films stay cartoons', () => {
    expect(
      fix({ items: [{ id: 'tv:1', media: 'tv', kind: 'cartoon' }] }).items[0]!
        .kind,
    ).toBe('animseries');
    expect(
      fix({ items: [{ id: 'movie:1', media: 'movie', kind: 'cartoon' }] })
        .items[0]!.kind,
    ).toBe('cartoon');
  });

  it('keeps unknown fields of the catalog and of items', () => {
    expect(
      fix({
        items: [
          {
            id: 'movie:1',
            media: 'movie',
            kind: 'film',
            from: 'rezka:топчики',
          },
        ],
        x: 1,
      }),
    ).toMatchObject({ x: 1, items: [{ from: 'rezka:топчики' }] });
  });
});

describe('tags', () => {
  it('allTags lists saved tags first, then tags found on items, once each', () => {
    expect(
      allTags({ tags: ['b'], items: [{ tags: ['a', 'b'] }, {}] } as Catalog),
    ).toEqual(['b', 'a']);
  });

  it('cleanTag trims, drops leading #, collapses spaces and cuts to 30', () => {
    expect(cleanTag('  ##мой   тег ')).toBe('мой тег');
    expect(cleanTag('# тег')).toBe('тег');
    expect(cleanTag('я'.repeat(40))).toHaveLength(30);
    expect(cleanTag('   ')).toBe('');
  });

  it('cleanTag keeps letters, digits, spaces and plain punctuation', () => {
    for (const name of [
      'Ёлки и 90-е',
      '18+',
      'R&B',
      "д'Артаньян",
      'Marvel: фаза 1 (2008)',
      'Ну, погоди!',
      'Что посмотреть?',
      '日本',
      'और',
    ])
      expect(cleanTag(name)).toBe(name);
    expect(cleanTag('ужасы/🎃<b>"%#_@')).toBe('ужасыb');
    expect(cleanTag('❤️ любимое')).toBe('любимое');
    // Буква с отдельным знаком — та же буква: иначе вышли бы два одинаковых тега.
    expect(cleanTag('и\u0306од')).toBe('йод');
  });

  it('cleanTag takes a name without a letter or a digit for an empty one', () => {
    for (const name of ['.', '..', '-', '?!', '( )'])
      expect(cleanTag(name)).toBe('');
  });
});

describe('kindOf', () => {
  it('maps animation and media to the four kinds', () => {
    expect(kindOf('movie', [16])).toBe('cartoon');
    expect(kindOf('tv', [16, 35])).toBe('animseries');
    expect(kindOf('tv', [18])).toBe('series');
    expect(kindOf('movie', [])).toBe('film');
  });
});

describe('recipes', () => {
  it('setStatus adds a new title with kind, status, added and updated', () => {
    const c: Catalog = { items: [], tags: [] };
    setStatus(matrix, 'liked', 'cartoon', now)(c);
    expect(c.items).toEqual([
      { ...matrix, kind: 'cartoon', status: 'liked', added: now, updated: now },
    ]);
  });

  it('setStatus does not bring back the tags and following of a title that has left the catalog', () => {
    // Такую запись помнит страница и хранит шаг истории.
    const gone: Item = {
      ...matrix,
      status: 'later',
      tags: ['old'],
      follow: true,
      added: 'A',
      updated: 'U',
    };
    const c: Catalog = { items: [], tags: [] };
    setStatus(gone, 'dropped', 'film', now)(c);
    const back = { ...matrix, status: 'dropped', added: now, updated: now };
    expect(c.items).toEqual([back]);
    // Отказ следить — слово пользователя, он остаётся.
    const refused: Catalog = { items: [], tags: [] };
    setStatus({ ...gone, follow: false }, 'dropped', 'film', now)(refused);
    expect(refused.items).toEqual([{ ...back, follow: false }]);
  });

  it('setStatus changes status, kind and updated of a saved title and keeps added', () => {
    const c: Catalog = {
      items: [
        { ...matrix, status: 'later', added: 'A', updated: 'U', tags: ['x'] },
      ],
      tags: ['x'],
    };
    setStatus(matrix, 'watched', 'cartoon', now)(c);
    expect(c.items).toEqual([
      {
        ...matrix,
        status: 'watched',
        kind: 'cartoon',
        added: 'A',
        updated: now,
        tags: ['x'],
      },
    ]);
  });

  it('a change of tags leaves «updated» alone: the list keeps its order', () => {
    const c: Catalog = {
      items: [{ ...matrix, status: 'later', updated: 'U', tags: ['a'] }],
      tags: ['a', 'b'],
    };
    addTag('movie:603', 'b')(c);
    dropTag('movie:603', 'a')(c);
    addTag('movie:603', 'new')(c);
    renameTag('new', 'b')(c);
    deleteTag('b')(c);
    expect(c.items[0]).toMatchObject({ updated: 'U', tags: [] });
  });

  it('dropTag takes only this tag off the title', () => {
    const c: Catalog = { items: [{ ...matrix, tags: ['b', 'a'] }], tags: [] };
    dropTag('movie:603', 'a')(c);
    expect(c.items[0]!.tags).toEqual(['b']);
  });

  it('addTag puts a new tag into c.tags and moves it to the end of the item tags', () => {
    const c: Catalog = { items: [{ ...matrix, tags: ['old'] }], tags: ['old'] };
    addTag('movie:603', 'new')(c);
    expect(c.tags).toEqual(['old', 'new']);
    expect(c.items[0]!.tags).toEqual(['old', 'new']);
    addTag('movie:603', 'old')(c);
    expect(c.tags).toEqual(['old', 'new']);
    expect(c.items[0]!.tags).toEqual(['new', 'old']);
  });

  it('createTag adds an empty list once; tags found only on items keep their place', () => {
    const c: Catalog = { items: [{ ...matrix, tags: ['a'] }], tags: [] };
    createTag('new')(c);
    createTag('new')(c);
    createTag('a')(c);
    expect(c.tags).toEqual(['a', 'new']);
    expect(c.items[0]!.tags).toEqual(['a']);
  });

  it('a list stays, empty and in its place, when its last title leaves it or the catalog', () => {
    const c: Catalog = {
      items: [
        { ...matrix, tags: ['a', 'b'] },
        { ...arcane, tags: ['c'] },
      ],
      tags: [],
    };
    dropTag('movie:603', 'a')(c);
    expect(allTags(c)).toEqual(['a', 'b', 'c']);
    dropTag('movie:603', 'b')(c);
    expect(c.items.map((i) => i.id)).toEqual(['tv:94605']);
    expect(allTags(c)).toEqual(['a', 'b', 'c']);
  });

  it('moveTag puts a tag before another or at the end; tags found only on items take part', () => {
    const start = () => {
      const c = fix({ items: [], tags: ['а', 'б', 'в'] });
      c.items.push({ id: 'movie:1', tags: ['г'] } as Item);
      return c;
    };
    const moved = (tag: string, before: string | null) => {
      const c = start();
      moveTag(tag, before)(c);
      return allTags(c);
    };
    expect(moved('в', 'а')).toEqual(['в', 'а', 'б', 'г']);
    expect(moved('а', 'в')).toEqual(['б', 'а', 'в', 'г']);
    expect(moved('а', null)).toEqual(['б', 'в', 'г', 'а']);
    expect(moved('г', 'б')).toEqual(['а', 'г', 'б', 'в']);
    // Пока правка ждала, тег удалили на другом устройстве: порядок не трогаем.
    expect(moved('нет', 'а')).toEqual(['а', 'б', 'в', 'г']);
    expect(moved('а', 'нет')).toEqual(['а', 'б', 'в', 'г']);
  });

  it('renameTag merges into an existing tag', () => {
    const c: Catalog = {
      items: [
        { ...matrix, tags: ['a', 'b'] },
        { ...arcane, tags: ['a'] },
      ],
      tags: ['a', 'b', 'c'],
    };
    renameTag('a', 'b')(c);
    expect(c.items.map((i) => i.tags)).toEqual([['b'], ['b']]);
    expect(c.tags).toEqual(['b', 'c']);
  });

  it('renameTag to a new name keeps the place; a tag only on items joins c.tags', () => {
    const c: Catalog = {
      items: [{ ...matrix, tags: ['a', 'c'] }],
      tags: ['a', 'c'],
    };
    renameTag('a', 'z')(c);
    expect(c.tags).toEqual(['z', 'c']);
    expect(c.items[0]!.tags).toEqual(['z', 'c']);
    const loose: Catalog = { items: [{ ...arcane, tags: ['q'] }], tags: [] };
    renameTag('q', 'w')(loose);
    expect(loose.tags).toEqual(['w']);
    expect(loose.items[0]!.tags).toEqual(['w']);
  });

  it('deleteTag removes the tag from c.tags and from every item', () => {
    const c: Catalog = {
      items: [{ ...matrix, tags: ['a', 'b'] }, { ...arcane }],
      tags: ['a', 'b'],
    };
    deleteTag('a')(c);
    expect(c.tags).toEqual(['b']);
    expect(c.items[0]!.tags).toEqual(['b']);
    expect(c.items[1]!.tags).toBeUndefined();
  });

  it('tagNew puts a title that is not in the catalog there with this tag only, in no list', () => {
    const c: Catalog = { items: [], tags: ['a'] };
    // Страница помнит запись, ушедшую из каталога: её список и теги сюда не идут.
    const gone: Item = {
      ...matrix,
      status: 'liked',
      tags: ['old'],
      follow: true,
      added: 'A',
      updated: 'U',
    };
    tagNew(gone, 'b', now)(c);
    expect(c).toEqual({
      items: [{ ...matrix, tags: ['b'], added: now, updated: now }],
      tags: ['a', 'b'],
    });
    expect(c.items[0]).not.toHaveProperty('status');
  });

  it('tagNew only adds the tag when another device has saved the title meanwhile', () => {
    const saved: Item = { ...matrix, status: 'liked', tags: ['a'], added: 'A' };
    const c: Catalog = { items: [{ ...saved }], tags: ['a'] };
    tagNew(matrix, 'b', now)(c);
    expect(c.items).toEqual([{ ...saved, tags: ['a', 'b'] }]);
  });

  it('a title in no list leaves the catalog with its last tag; the tag stays', () => {
    const start = (): Catalog => ({
      items: [
        { ...matrix, tags: ['a', 'b'] },
        { ...arcane, status: 'later', tags: ['a'] },
      ],
      tags: ['a', 'b'],
    });
    const c = start();
    dropTag('movie:603', 'a')(c);
    expect(c.items.map((i) => i.id)).toEqual(['movie:603', 'tv:94605']);
    dropTag('movie:603', 'b')(c);
    dropTag('tv:94605', 'a')(c);
    expect(c.items.map((i) => i.id)).toEqual(['tv:94605']);
    expect(allTags(c)).toEqual(['a', 'b']);
    const d = start();
    deleteTag('a')(d);
    deleteTag('b')(d);
    expect(d.items.map((i) => i.id)).toEqual(['tv:94605']);
  });

  it('leaveList: tags keep the title in the catalog, without them it leaves', () => {
    const c: Catalog = {
      items: [
        { ...matrix, status: 'later', tags: ['a'], follow: true, updated: 'U' },
        { ...arcane, status: 'later', tags: [] },
      ],
      tags: ['a'],
    };
    leaveList('movie:603', 'later')(c);
    leaveList('tv:94605', 'later')(c);
    expect(c.items).toEqual([{ ...matrix, tags: ['a'], updated: 'U' }]);
    expect(c.items[0]).not.toHaveProperty('status');
    expect(c.items[0]).not.toHaveProperty('follow');
  });

  it('returnToList undoes leaveList: the title is as it was, tags put on since stay', () => {
    const was: Item = {
      ...matrix,
      status: 'later',
      tags: ['a'],
      follow: true,
      updated: 'U',
    };
    const gone: Item = { ...arcane, status: 'later', updated: 'U' };
    const c: Catalog = { items: [{ ...was }, { ...gone }], tags: ['a'] };
    leaveList(was.id, 'later')(c);
    leaveList(gone.id, 'later')(c);
    c.items[0]!.tags = ['a', 'b'];
    returnToList(was)(c);
    returnToList(gone)(c);
    expect(c.items).toEqual([{ ...was, tags: ['a', 'b'] }, gone]);
  });

  it('returnToList does not bring back the tags taken off since: without them the title was gone', () => {
    const was: Item = { ...matrix, status: 'later', tags: ['a'] };
    const c: Catalog = { items: [], tags: ['a'] };
    returnToList(was)(c);
    expect(c.items[0]).toMatchObject({ id: was.id, status: 'later' });
    expect(c.items[0]).not.toHaveProperty('tags');
  });

  it('returnToList leaves alone a title that is in another list by now', () => {
    const c: Catalog = { items: [{ ...matrix, status: 'watched' }], tags: [] };
    returnToList({ ...matrix, status: 'later' })(c);
    expect(c.items).toEqual([{ ...matrix, status: 'watched' }]);
  });

  it('returnTag undoes deleteTag: the place, the titles and those it alone held', () => {
    const was: Catalog = {
      items: [
        { ...matrix, status: 'liked', tags: ['a', 'b', 'c'] },
        { ...arcane, status: undefined, tags: ['b'] },
      ],
      tags: ['a', 'b', 'c'],
    };
    const c = structuredClone(was);
    deleteTag('b')(c);
    expect(c.items).toHaveLength(1);
    returnTag(was, 'b')(c);
    expect(c).toEqual(was);
  });

  it('returnTag undoes a merge; what was done since stays', () => {
    const was: Catalog = {
      items: [
        { ...matrix, status: 'liked', tags: ['a'] },
        { ...arcane, status: 'liked', tags: ['c', 'a'] },
      ],
      tags: ['a', 'b', 'c'],
    };
    const c = structuredClone(was);
    renameTag('a', 'c')(c);
    c.items[0]!.tags!.push('new');
    c.tags.push('new');
    returnTag(was, 'a', 'c')(c);
    expect(c.tags).toEqual(['a', 'b', 'c', 'new']);
    expect(c.items.map((i) => i.tags)).toEqual([
      ['a', 'new'],
      ['c', 'a'],
    ]);
  });

  it('returnTag does not bring back a title removed since', () => {
    const was: Catalog = {
      items: [{ ...matrix, status: 'liked', tags: ['a'] }],
      tags: ['a'],
    };
    const c: Catalog = { items: [], tags: [] };
    returnTag(was, 'a')(c);
    expect(c).toEqual({ items: [], tags: ['a'] });
  });

  it('leaveList leaves alone a title another device has put in another list', () => {
    const c: Catalog = { items: [{ ...matrix, status: 'watched' }], tags: [] };
    leaveList('movie:603', 'later')(c);
    expect(c.items).toEqual([{ ...matrix, status: 'watched' }]);
  });
});

describe('following', () => {
  const liked: Item = {
    ...arcane,
    status: 'liked',
    added: 'A',
    updated: 'U',
  };

  it('setFollow writes «off» explicitly and leaves «updated» alone', () => {
    const c: Catalog = { items: [{ ...liked }], tags: [] };
    setFollow(arcane, false, 'animseries', now)(c);
    expect(c.items).toEqual([{ ...liked, follow: false }]);
    // У фильма правило без поля тоже даёт «нет», но невышедшее без слова следилось бы.
    const film: Catalog = {
      items: [{ ...matrix, status: 'later' }],
      tags: [],
    };
    setFollow(matrix, false, 'film', now)(film);
    expect(film.items[0]!.follow).toBe(false);
  });

  it('setFollow drops the field only when «on» is the default', () => {
    const c: Catalog = { items: [{ ...liked, follow: false }], tags: [] };
    setFollow(arcane, true, 'animseries', now)(c);
    expect(c.items[0]).not.toHaveProperty('follow');
    const film: Catalog = {
      items: [{ ...matrix, status: 'later' }],
      tags: [],
    };
    setFollow(matrix, true, 'film', now)(film);
    expect(film.items[0]!.follow).toBe(true);
  });

  it('setStatus stops following what is dropped, and only then', () => {
    const c: Catalog = {
      items: [{ ...arcane, status: 'later', follow: true }],
      tags: [],
    };
    setStatus(arcane, 'watched', 'animseries', now)(c);
    expect(c.items[0]!.follow).toBe(true);
    setStatus(arcane, 'dropped', 'animseries', now)(c);
    expect(c.items[0]).not.toHaveProperty('follow');
    // Включённое после броска держится: «позови, когда выйдет сезон».
    setFollow(arcane, true, 'animseries', now)(c);
    expect(c.items[0]!.follow).toBe(true);
    // Отказ следить — слово пользователя, бросок его не стирает.
    setFollow(arcane, false, 'animseries', now)(c);
    setStatus(arcane, 'liked', 'animseries', now)(c);
    setStatus(arcane, 'dropped', 'animseries', now)(c);
    expect(c.items[0]!.follow).toBe(false);
  });

  it('setFollow puts a title that is not in the catalog into «later»', () => {
    const c: Catalog = { items: [], tags: [] };
    setFollow(matrix, true, 'cartoon', now)(c);
    expect(c.items).toEqual([
      {
        ...matrix,
        kind: 'cartoon',
        status: 'later',
        follow: true,
        added: now,
        updated: now,
      },
    ]);
  });

  it('setFollow puts a title that has only tags into «later», with them', () => {
    const c: Catalog = { items: [], tags: [] };
    tagNew(matrix, 'a', 'A')(c);
    setFollow(matrix, true, 'film', now)(c);
    expect(c.items).toEqual([
      {
        ...matrix,
        tags: ['a'],
        status: 'later',
        follow: true,
        added: 'A',
        updated: now,
      },
    ]);
  });

  it('setFollow adds nothing to stop following what is not there', () => {
    const c: Catalog = { items: [], tags: [] };
    setFollow(matrix, false, 'film', now)(c);
    expect(c.items).toEqual([]);
  });

  it('markSeen writes the day and leaves «updated» alone', () => {
    const c: Catalog = { items: [{ ...liked }], tags: [] };
    markSeen('tv:94605', '2026-12-23')(c);
    expect(c.items).toEqual([{ ...liked, seen: '2026-12-23' }]);
    markSeen('movie:603', '2026-12-23')(c);
    expect(c.items).toHaveLength(1);
  });
});

describe('commitMessage', () => {
  it('formats commits the way the old site did', () => {
    expect(commitMessage.status('Топчик', 'Матрица')).toBe('Топчик: Матрица');
    expect(commitMessage.tag(true, 'tag', 'Матрица')).toBe('+#tag: Матрица');
    expect(commitMessage.tag(false, 'tag', 'Матрица')).toBe('-#tag: Матрица');
    expect(commitMessage.leave('Топчик', 'Матрица')).toBe('-Топчик: Матрица');
    expect(commitMessage.createTag('a')).toBe('new #a');
    expect(commitMessage.renameTag('a', 'b')).toBe('rename #a → #b');
    expect(commitMessage.deleteTag('a')).toBe('delete #a');
  });
});

describe('itemOf', () => {
  it('finds a record by id through one map per catalog', () => {
    const c = fix({ items: [{ id: 'movie:1', title: 'А' }], tags: [] });
    expect(itemOf(c, 'movie:1')?.title).toBe('А');
    expect(itemOf(c, 'movie:2')).toBeUndefined();
    const next = { ...c, items: [] };
    expect(itemOf(next, 'movie:1')).toBeUndefined();
  });
});
