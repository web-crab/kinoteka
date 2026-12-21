import { describe, expect, it } from 'vitest';
import { columnsOf, rowsToDraw } from './gridRows';

describe('columnsOf', () => {
  it('counts the tracks of a computed grid-template-columns', () => {
    expect(columnsOf('236px 236px 236px')).toBe(3);
    expect(columnsOf('193.594px 193.594px')).toBe(2);
    expect(columnsOf('200px 200px 200px 200px 200px')).toBe(5);
  });

  it('is 0 where there is no grid laid out: no layout (jsdom), not a grid', () => {
    expect(columnsOf('')).toBe(0);
    expect(columnsOf('none')).toBe(0);
  });
});

describe('rowsToDraw', () => {
  it('adds the rows of the kept items to the rows in sight, each once, in order', () => {
    // Five columns: item 0 is in row 0, item 26 in row 5 (in sight already).
    expect(rowsToDraw([3, 4, 5], [0, 26], 5, 50)).toEqual([0, 3, 4, 5]);
    expect(rowsToDraw([3, 4], [49], 5, 10)).toEqual([3, 4, 9]);
  });

  it('skips an item not in the list (-1) or past its end', () => {
    expect(rowsToDraw([0, 1], [-1, 500], 5, 10)).toEqual([0, 1]);
  });

  it('keeps nothing extra without kept items', () => {
    expect(rowsToDraw([2, 3, 4], [], 4, 30)).toEqual([2, 3, 4]);
  });
});
