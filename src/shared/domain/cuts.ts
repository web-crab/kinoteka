// TMDB часто ведёт аниме одним сезоном: серии «Кайдзю № 8» идут подряд с 1-й по 23-ю, хотя сезонов
// два. Сколько серий в каждом, знает IMDb; отсюда границы, по которым этот один сезон режут.
// Общее у сборки памяти, задачи «Ждётся» и сайта. Node выполняет файл как есть: из сайта — типы.
import type { Dates, Ep } from '../follow/news.ts';

/** Граница: сколько серий до нового сезона, по сквозному счёту, и день его первой серии. */
export type Cut = readonly [after: number, day: string];

/** Между сезонами бывает перерыв, в днях; граница IMDb посреди показа — не сезон. */
export const BREAK = 21;

/**
 * Границы сезонов по счёту IMDb (`counts`: серий в каждом сезоне) и дням серий TMDB. Сезон, до
 * которого TMDB ещё не дошёл, не в счёт. Хоть одна граница не на перерыве — IMDb делит сериал как-то
 * по-своему, и он остаётся целым.
 */
export function cutsOf(
  counts: readonly number[],
  days: readonly (string | null)[],
): Cut[] {
  const cuts: Cut[] = [];
  let after = 0;
  for (const count of counts.slice(0, -1)) {
    after += count;
    const day = days[after];
    if (!day) break;
    const before = days[after - 1];
    if (!before || Date.parse(day) - Date.parse(before) <= BREAK * 86_400_000) {
      return [];
    }
    cuts.push([after, day]);
  }
  return cuts;
}

/** Серия сквозного счёта на своём месте: 13-я → первая второго сезона. */
export function placeOf(
  cuts: readonly Cut[],
  n: number,
): { season: number; episode: number } {
  const passed = cuts.filter(([after]) => after < n);
  return { season: passed.length + 1, episode: n - (passed.at(-1)?.[0] ?? 0) };
}

/** Даты сериала с настоящими сезонами. Завёл их сам TMDB — его и остаются. */
export function cutDates(
  dates: Dates,
  cuts: readonly Cut[] | undefined,
): Dates {
  const { last, next, seasons } = dates;
  if (!cuts?.length || seasons?.length !== 1) return dates;
  const placed = (ep: Ep): Ep => ({
    ...ep,
    ...placeOf(cuts, ep.episode),
    ...(cuts.some(([after]) => after === ep.episode) && { finale: true }),
  });
  return {
    ...dates,
    ...(last && { last: placed(last) }),
    ...(next && { next: placed(next) }),
    seasons: [...seasons, ...cuts.map(([, day], i) => ({ n: i + 2, day }))],
  };
}
