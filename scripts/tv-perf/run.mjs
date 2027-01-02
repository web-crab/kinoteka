// План замера: порядок заходов, повторы, сколько осталось. Общий для страниц стенда и тестов.

/** Где страницы стенда держат идущий замер (localStorage). */
export const RUN_KEY = 'kt-perf.run';
/** Сколько занимает заход, пока ни один не измерен, мс. */
const GUESS = 80e3;
/** Больше стольких раз испорченный заход не повторяется. */
const RETRIES = 2;

/**
 * Порядок вариантов в круге (с первого). Круги идут парами, второй — первый задом наперёд:
 * у всех вариантов среднее место одно, и прогрев телевизора никому не помогает. Начало пары
 * сдвигается, а соседи чередуются через край, поэтому после одного и того же варианта не идёт
 * всегда один и тот же.
 */
export function orderOf(keys, round) {
  const n = keys.length;
  const shift = Math.floor((round - 1) / 2);
  const row = keys.map((_, i) => {
    const step = i % 2 ? (i + 1) / 2 : n - i / 2;
    return keys[(step + shift) % n];
  });
  return round % 2 ? row : row.reverse();
}

/** Заходы кругов `from`…`to`. */
export const roundsOf = (keys, from, to) =>
  Array.from({ length: to - from + 1 }, (_, i) =>
    orderOf(keys, from + i).map((build) => ({ build, round: from + i })),
  ).flat();

/**
 * Новый замер. Первый заход — разминка, круг 0: он открывает соединения и греет серверы TMDB, в
 * отчёт не идёт.
 */
export const newRun = (keys, rounds, id) => ({
  id,
  keys,
  rounds,
  plan: [{ build: keys[0], round: 0 }, ...roundsOf(keys, 1, rounds)],
  i: 0,
  // 0 — сайт открывается впервые и кладёт на устройство своё, 1 — обычный запуск и шаги.
  phase: 0,
  times: [],
});

/** Ещё `more` кругов к законченному замеру. */
export const extended = (run, more) => ({
  ...run,
  rounds: run.rounds + more,
  plan: [...run.plan, ...roundsOf(run.keys, run.rounds + 1, run.rounds + more)],
});

/**
 * Заход кончился; испорченный (`spoiled`) повторится в конце. Два захода подряд, где не прошёл один
 * и тот же шаг (`broken`), — сломан сценарий, и повторять незачем: план кончается на этом месте.
 * 02.01.2027 такой шаг полчаса гонял телевизор зря.
 */
export function finished(run, { ms, spoiled, broken = '' }) {
  if (broken && broken === run.broken)
    return {
      ...run,
      i: run.i + 1,
      phase: 0,
      times: [...run.times, ms],
      plan: run.plan.slice(0, run.i + 1),
      stopped: broken,
    };
  const visit = run.plan[run.i];
  const tries = run.plan.filter(
    (v) => v.build === visit.build && v.round === visit.round,
  ).length;
  const again = spoiled && visit.round > 0 && tries <= RETRIES;
  return {
    ...run,
    i: run.i + 1,
    phase: 0,
    times: [...run.times, ms],
    broken,
    plan: [
      ...run.plan.slice(0, run.i),
      spoiled ? { ...visit, spoiled: true } : visit,
      ...run.plan.slice(run.i + 1),
      ...(again ? [{ build: visit.build, round: visit.round }] : []),
    ],
  };
}

/** Сколько минут осталось, по средней длине законченных заходов. */
export function minutesLeft(run) {
  const { times } = run;
  const mean = times.length
    ? times.reduce((a, b) => a + b, 0) / times.length
    : GUESS;
  return Math.ceil(((run.plan.length - run.i) * mean) / 60e3);
}
