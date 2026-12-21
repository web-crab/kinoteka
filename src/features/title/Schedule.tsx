import { dayOf, dayText, inDays } from '../../shared/domain/schedule';
import { cx } from '../../shared/lib/cx';
import type { Episode } from '../../shared/tmdb/window';
import { SECTION_HEAD as HEAD } from '../../shared/ui/Block';

/**
 * «Новые серии» of a series that still airs: the episodes ahead, the nearest first and
 * brighter, each with its day and how soon. The days are TMDB's, of the first showing
 * where the series is made. Nothing without episodes ahead.
 */
export function Schedule(props: { episodes: readonly Episode[] }) {
  if (!props.episodes.length) return null;
  const today = dayOf(new Date());
  return (
    <section aria-label="Новые серии" className="relative mt-8">
      <h3 className={HEAD}>Новые серии</h3>
      <ul className="m-0 flex max-w-[640px] list-none flex-col p-0">
        {props.episodes.map((e, i) => (
          <li
            key={`${e.season}-${e.episode}`}
            className={cx(
              'flex items-baseline justify-between gap-4 border-mauve-800 py-2 text-sm lg:text-[15px]',
              i > 0 && 'border-t',
              i === 0 ? 'font-bold text-mauve-50' : 'text-mauve-300',
            )}
          >
            <span className="min-w-0">
              <span className="whitespace-nowrap">
                {e.season} сезон, {e.episode} серия
              </span>
              {e.name && (
                <>
                  {' '}
                  <span
                    className={cx(i === 0 && 'font-semibold text-mauve-200')}
                  >
                    · «{e.name}»
                  </span>
                </>
              )}
              {e.finale && (
                <>
                  {' '}
                  <span className="whitespace-nowrap text-mauve-400">
                    · финал сезона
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
