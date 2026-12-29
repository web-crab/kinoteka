import { expect, it } from 'vitest';
import { needed, withPage, type KeptPage } from './keptPages';

interface Place {
  at: string;
  kind?: string;
}
type Kept = readonly KeptPage<Place>[];
type Rules = Partial<Parameters<typeof withPage<Place>>[2]>;

const show = (kept: Kept, page: Place, y = 0, rules: Rules = {}, step = 0) =>
  withPage(
    kept,
    { path: page.at, page, y, step },
    { still: () => false, ...rules },
  );
const walk = (...pages: Place[]) =>
  pages.reduce<Kept>((kept, page) => show(kept, page), []);
const paths = (kept: Kept) => kept.map((p) => p.path);
const newest = (kept: Kept, max: number) =>
  needed(kept, { path: null, step: 0 }, { max });

it('a new place joins the others; the ones shown longest ago go', () => {
  const kept = walk({ at: 'a' }, { at: 'b' }, { at: 'a' }, { at: 'c' });
  expect(paths(kept)).toEqual(['a', 'b', 'c']);
  expect(newest(kept, 3)).toBe(kept);
  expect(paths(newest(kept, 2))).toEqual(['a', 'c']);
  expect(paths(newest(kept, 1))).toEqual(['c']);
});

it('the place on screen stays the same object, and the kept ones do not move', () => {
  const kept = walk({ at: 'a' }, { at: 'b' });
  expect(show(kept, { at: 'b' }, 500)).toBe(kept);
  const back = show(kept, { at: 'a' }, 500);
  expect(paths(back)).toEqual(['a', 'b']);
  expect(back[0]?.page).toBe(kept[0]?.page);
  expect(back[0]?.start).toEqual({ y: 500 });
});

it('another type is the same place, begun anew, unless the scroll stays', () => {
  const kept = walk({ at: 'a' });
  const film = { at: 'a', kind: 'film' };
  const [anew] = show(kept, film);
  expect(anew).toMatchObject({ key: kept[0]?.key, page: film });
  expect(anew?.start).not.toBe(kept[0]?.start);
  const [stays] = show(kept, film, 0, { still: () => true });
  expect(stays?.start).toBe(kept[0]?.start);
});

it('a renamed place is the same page, and its old name is not kept', () => {
  const kept = walk({ at: 'a' }, { at: 'old' });
  const renamed = show(kept, { at: 'new' }, 0, { moved: () => true });
  expect(paths(renamed)).toEqual(['a', 'new']);
  expect(renamed[1]?.key).toBe(kept[1]?.key);
});

it('a place forgotten and shown again is a new page', () => {
  const kept = walk({ at: 'a' }, { at: 'b' });
  const again = show(newest(kept, 1), { at: 'a' });
  expect(paths(again)).toEqual(['b', 'a']);
  expect(again[1]?.key).not.toBe(kept[0]?.key);
});

it('opened once: the ones ahead in history go, the one on screen stays', () => {
  const kept = ['a', 'b', 'c'].reduce<Kept>(
    (all, at, step) => show(all, { at }, 0, {}, step),
    [],
  );
  const rules = { max: 3, once: true };
  expect(paths(needed(kept, { path: 'b', step: 1 }, rules))).toEqual([
    'a',
    'b',
  ]);
  expect(paths(needed(kept, { path: null, step: 1 }, rules))).toEqual(['a']);
  expect(needed(kept, { path: null, step: 3 }, rules)).toBe(kept);
});
