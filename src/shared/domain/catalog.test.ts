import { describe, expect, it } from 'vitest';
import {
  itemOf,
  addTag,
  allTags,
  cleanTag,
  commitMessage,
  deleteTag,
  fix,
  kindOf,
  removeItem,
  restoreItem,
  renameTag,
  setStatus,
  toggleTag,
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

  it('setStatus changes status, kind and updated of a saved title and keeps added', () => {
    const c: Catalog = {
      items: [
        { ...matrix, status: 'later', added: 'A', updated: 'U', tags: ['x'] },
      ],
      tags: ['x'],
    };
    setStatus(matrix, 'meh', 'cartoon', now)(c);
    expect(c.items).toEqual([
      {
        ...matrix,
        status: 'meh',
        kind: 'cartoon',
        added: 'A',
        updated: now,
        tags: ['x'],
      },
    ]);
  });

  it('toggleTag adds the tag to the end and removes it', () => {
    const c: Catalog = { items: [{ ...matrix, tags: ['b', 'a'] }], tags: [] };
    toggleTag('movie:603', 'b', true)(c);
    expect(c.items[0]!.tags).toEqual(['a', 'b']);
    toggleTag('movie:603', 'a', false)(c);
    expect(c.items[0]!.tags).toEqual(['b']);
    const bare: Catalog = { items: [{ ...arcane }], tags: [] };
    toggleTag('tv:94605', 'x', true)(bare);
    expect(bare.items[0]!.tags).toEqual(['x']);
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

  it('removeItem removes only that title', () => {
    const c: Catalog = { items: [{ ...matrix }, { ...arcane }], tags: [] };
    removeItem('movie:603')(c);
    expect(c.items.map((i) => i.id)).toEqual(['tv:94605']);
  });

  it('restoreItem puts a removed title back as it was, at its place', () => {
    const mine: Item = {
      ...matrix,
      status: 'liked',
      tags: ['киберпанк'],
      added: '2026-01-01T00:00:00.000Z',
      updated: '2026-02-01T00:00:00.000Z',
      from: 'rezka:топчики',
    };
    const c: Catalog = {
      items: [{ ...arcane }, mine, { ...arcane, id: 'tv:1' }],
      tags: ['киберпанк'],
    };
    removeItem(mine.id)(c);
    restoreItem(mine, 1)(c);
    expect(c.items.map((i) => i.id)).toEqual(['tv:94605', 'movie:603', 'tv:1']);
    expect(c.items[1]).toEqual(mine);
    expect(c.items[1]!.tags).not.toBe(mine.tags);
  });

  it('restoreItem: a shorter catalog takes the title at its end; a deleted tag comes back', () => {
    const mine: Item = { ...matrix, status: 'liked', tags: ['киберпанк'] };
    const c: Catalog = { items: [{ ...arcane }], tags: [] };
    restoreItem(mine, 7)(c);
    expect(c.items.map((i) => i.id)).toEqual(['tv:94605', 'movie:603']);
    expect(c.tags).toEqual(['киберпанк']);
  });

  it('restoreItem leaves a title saved again since as it is', () => {
    const c: Catalog = {
      items: [{ ...matrix, status: 'later' }],
      tags: [],
    };
    restoreItem({ ...matrix, status: 'liked' }, 0)(c);
    expect(c.items).toEqual([{ ...matrix, status: 'later' }]);
  });
});

describe('commitMessage', () => {
  it('formats commits the way the old site did', () => {
    expect(commitMessage.status('Топчик', 'Матрица')).toBe('Топчик: Матрица');
    expect(commitMessage.tag(true, 'tag', 'Матрица')).toBe('+#tag: Матрица');
    expect(commitMessage.tag(false, 'tag', 'Матрица')).toBe('-#tag: Матрица');
    expect(commitMessage.remove('Матрица')).toBe('delete: Матрица');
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
