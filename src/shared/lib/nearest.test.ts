import { expect, it } from 'vitest';
import { nearest, type Box } from './nearest';

const box = (left: number, top: number, width: number, height = 32): Box => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
});

// Two rows of chips 8 px apart, a footer under them: as the tag menu wraps them.
const a = box(0, 0, 120);
const b = box(128, 0, 100);
const c = box(236, 0, 90);
const d = box(0, 40, 70);
const e = box(78, 40, 110);
const f = box(196, 40, 130);
const add = box(0, 100, 130);
const edit = box(220, 100, 120);
const all = [a, b, c, d, e, f, add, edit];
const from = (x: Box, dir: Parameters<typeof nearest>[2]) => {
  const i = nearest(
    x,
    all.filter((y) => y !== x),
    dir,
  );
  return i < 0 ? null : all.filter((y) => y !== x)[i];
};

it('right and left keep to the row', () => {
  expect(from(a, 'right')).toBe(b);
  expect(from(b, 'right')).toBe(c);
  expect(from(c, 'left')).toBe(b);
  expect(from(e, 'left')).toBe(d);
});

it('down and up go to the nearest box across the rows', () => {
  expect(from(b, 'down')).toBe(e);
  expect(from(c, 'down')).toBe(f);
  expect(from(e, 'up')).toBe(b);
  expect(from(f, 'down')).toBe(edit);
  expect(from(add, 'up')).toBe(d);
});

it('nothing that way: -1', () => {
  expect(from(c, 'right')).toBeNull();
  expect(from(a, 'up')).toBeNull();
  expect(from(d, 'left')).toBeNull();
  expect(from(edit, 'down')).toBeNull();
});

it('a box beside but touching counts; one behind does not', () => {
  const left = box(0, 0, 50);
  const touching = box(49, 0, 50);
  expect(nearest(left, [touching], 'right')).toBe(0);
  expect(nearest(touching, [left], 'right')).toBe(-1);
});
