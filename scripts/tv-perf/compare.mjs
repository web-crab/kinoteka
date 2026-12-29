// Сравнение вариантов: внутри круга, а не между кругами, и с шумом самого замера.

export function median(values) {
  const s = values.filter((x) => x >= 0).sort((a, b) => a - b);
  if (!s.length) return null;
  const half = s.length >> 1;
  return s.length % 2 ? s[half] : (s[half - 1] + s[half]) / 2;
}

/**
 * Один вариант против основного. `mine` и `base` — число каждого круга (Map: круг → число), `noise`
 * — шум замера (`noiseOf`). Разница есть, только если круги показали в одну сторону (из каждых пяти
 * один может спорить) и её середина больше шума.
 */
export function compare(mine, base, noise) {
  const diffs = [...mine]
    .filter(([round]) => base.has(round))
    .map(([round, x]) => x - base.get(round))
    .sort((a, b) => a - b);
  if (!diffs.length) return null;
  const half = diffs.length >> 1;
  const diff =
    diffs.length % 2 ? diffs[half] : (diffs[half - 1] + diffs[half]) / 2;
  const against = diffs.filter((d) => Math.sign(d) !== Math.sign(diff)).length;
  return {
    diff,
    from: diffs[0],
    to: diffs.at(-1),
    sure:
      diffs.length > 2 &&
      against <= Math.floor(diffs.length / 5) &&
      Math.abs(diff) > noise,
  };
}

const gaps = (main, copy) =>
  [...(copy ?? [])]
    .filter(([round]) => main.has(round))
    .map(([round, x]) => Math.abs(x - main.get(round)))
    .sort((a, b) => a - b);

/**
 * Шум: насколько основной вариант расходится со своей точной копией за круг. Самое большое
 * расхождение, а с четырёх кругов — второе: один случайный круг спрятал бы настоящую разницу.
 * Копии нет — 0.
 */
export function noiseOf(main, copy) {
  const all = gaps(main, copy);
  return all.at(all.length > 3 ? -2 : -1) ?? 0;
}

/** Основной вариант и его копия — одна сборка, измеренная за круг дважды: берётся середина. */
export const baseOf = (main, copy) =>
  new Map(
    [...main].map(([round, x]) => [
      round,
      copy?.has(round) ? (x + copy.get(round)) / 2 : x,
    ]),
  );
