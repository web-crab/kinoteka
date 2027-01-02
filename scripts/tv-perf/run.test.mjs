import { expect, it } from 'vitest';
import { extended, finished, newRun, orderOf } from './run.mjs';

const KEYS = ['a', 'b', 'c', 'd', 'e'];

it('every round holds each variant once, and over a pair of rounds their mean place is one', () => {
  for (const keys of [KEYS, KEYS.slice(0, 4)]) {
    const place = Object.fromEntries(keys.map((k) => [k, 0]));
    for (let round = 1; round <= 4; round++) {
      const order = orderOf(keys, round);
      expect([...order].sort()).toEqual(keys);
      order.forEach((k, i) => (place[k] += i));
    }
    expect(new Set(Object.values(place)).size).toBe(1);
  }
});

it('no variant always comes after the same one', () => {
  const before = Object.fromEntries(KEYS.map((k) => [k, new Set()]));
  for (let round = 1; round <= 4; round++)
    orderOf(KEYS, round).forEach((k, i, order) => {
      if (i) before[k].add(order[i - 1]);
    });
  for (const k of KEYS) expect(before[k].size).toBeGreaterThan(1);
});

it('a spoiled visit is repeated at the end, but not without end', () => {
  let run = newRun(['a', 'b'], 1, 1);
  expect(run.plan.map((v) => v.round)).toEqual([0, 1, 1]);
  run = finished(run, { ms: 1, spoiled: false });
  const { build } = run.plan[run.i];
  run = finished(run, { ms: 1, spoiled: true });
  expect(run.plan).toHaveLength(4);
  expect(run.plan[3]).toEqual({ build, round: 1 });
  run = finished(run, { ms: 1, spoiled: false });
  run = finished(run, { ms: 1, spoiled: true });
  run = finished(run, { ms: 1, spoiled: true });
  expect(run.plan).toHaveLength(5);
  expect(run.i).toBe(5);
});

it('more rounds go on from the last one', () => {
  const run = extended(newRun(['a', 'b'], 2, 1), 2);
  expect(run.rounds).toBe(4);
  expect(run.plan.map((v) => v.round)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
});

it('the same step failing twice in a row ends the run, a step failing once does not', () => {
  const fail = { ms: 1, spoiled: 'typing: no', broken: 'typing' };
  const fine = { ms: 1, spoiled: '' };
  const start = newRun(['a', 'b'], 4, 1);
  const stopped = finished(finished(start, fail), fail);
  expect(stopped.stopped).toBe('typing');
  expect(stopped.i).toBe(stopped.plan.length);
  const going = finished(finished(finished(start, fail), fine), fail);
  expect(going.stopped).toBeUndefined();
  expect(going.i).toBeLessThan(going.plan.length);
});
