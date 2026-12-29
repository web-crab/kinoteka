import { describe, expect, it } from 'vitest';
import { columnsOf, rowsInSight, rowsToDraw } from './gridRows';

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

describe('rowsInSight', () => {
  // Ряд 400, зазор 20, сетка начинается на 100-м пикселе; экран 800.
  const layout = { row: 400, gap: 20, top: 100 };
  const at = (y: number, spare = 0, rows = 50) =>
    rowsInSight({ y, height: 800 }, layout, rows, spare);

  it('is the rows any part of which is on the screen', () => {
    // Ряд 0: 100–500, ряд 1: 520–920.
    expect(at(0)).toEqual([0, 1]);
    // Ряд 0 ушёл ровно за верхний край, ряд 2 (940–1340) показался снизу.
    expect(at(499)).toEqual([0, 2]);
    expect(at(500)).toEqual([1, 2]);
  });

  it('takes the spare rows past each edge, but not past the grid', () => {
    expect(at(0, 1)).toEqual([0, 2]);
    expect(at(5000, 1)).toEqual([10, 14]);
    expect(at(5000, 1, 12)).toEqual([10, 11]);
  });

  it('is the nearest row of a grid above or below the screen', () => {
    expect(at(90_000)).toEqual([49, 49]);
    expect(rowsInSight({ y: 0, height: 60 }, layout, 50, 1)).toEqual([0, 1]);
  });

  it('has no rows in an empty grid', () => {
    expect(at(0, 1, 0)).toEqual([0, -1]);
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
