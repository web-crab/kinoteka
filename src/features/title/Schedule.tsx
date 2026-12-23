import { dayOf, dayText, inDays } from '../../shared/domain/schedule';
import { cx } from '../../shared/lib/cx';
import type { Episode } from '../../shared/tmdb/window';
import { SECTION_HEAD as HEAD } from '../../shared/ui/Block';

/**
 * «Новые серии» of a series that still airs: the episodes ahead in two columns (one on a
 * phone), the nearest first and brighter, each with its day and how soon; the season is in
 * the heading. No names: TMDB has none in Russian for an episode ahead, so the window's
 * answer keeps none. The days are TMDB's, of the first showing where the series is made. Nothing without episodes ahead.
 */
export function Schedule(props: { episodes: readonly Episode[] }) {
  const first = props.episodes[0];
  if (!first) return null;
  const today = dayOf(new Date());
  const oneSeason = props.episodes.every((e) => e.season === first.season);
  return (
    <section aria-label="Новые серии" className="relative mt-8">
      <h3 className={HEAD}>
        Новые серии
        {oneSeason && (
          <span className="text-mauve-500"> · {first.season} сезон</span>
        )}
      </h3>
      <ul className="m-0 max-w-[760px] list-none gap-x-10 p-0 sm:columns-2">
        {props.episodes.map((e, i) => (
          <li
            key={`${e.season}-${e.episode}`}
            className={cx(
              'flex break-inside-avoid items-baseline justify-between gap-4 border-b border-mauve-800 py-2 text-sm lg:text-[15px]',
              i === 0 ? 'font-bold text-mauve-50' : 'text-mauve-300',
            )}
          >
            <span className="min-w-0">
              <span className="whitespace-nowrap">
                {oneSeason ? '' : `${e.season} сезон, `}
                {e.episode} серия
              </span>
              {e.finale && (
                <>
                  {' '}
                  <span className="whitespace-nowrap text-mauve-400">
                    · финал
                  </span>
                </>
              )}
            </span>
            <span className="flex-none text-right whitespace-nowrap tabular-nums">
              {dayText(e.date, today)}
              <span className="font-semibold text-mauve-400">
                {' '}
                · {inDays(e.date, today)}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
