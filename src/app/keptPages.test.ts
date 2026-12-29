import { expect, it } from 'vitest';
import { withPage, type KeptPage } from './keptPages';

interface Place {
  at: string;
  kind?: string;
}
type Kept = readonly KeptPage<Place>[];
type Rules = Partial<Parameters<typeof withPage<Place>>[2]>;

const show = (kept: Kept, page: Place, y = 0, rules: Rules = {}) =>
  withPage(
    kept,
    { path: page.at, page, y },
    { max: 3, still: () => false, ...rules },
  );
const walk = (...pages: Place[]) =>
  pages.reduce<Kept>((kept, page) => show(kept, page), []);
const paths = (kept: Kept) => kept.map((p) => p.path);

it('a new place joins the others; the one shown longest ago goes', () => {
  const kept = walk({ at: 'a' }, { at: 'b' }, { at: 'a' }, { at: 'c' });
  expect(paths(kept)).toEqual(['a', 'b', 'c']);
  expect(paths(show(kept, { at: 'd' }))).toEqual(['a', 'c', 'd']);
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

it('one place kept: a new one takes its place as a new page', () => {
  const kept = walk({ at: 'a' });
  const next = show(kept, { at: 'b' }, 0, { max: 1 });
  expect(paths(next)).toEqual(['b']);
  expect(next[0]?.key).not.toBe(kept[0]?.key);
});
