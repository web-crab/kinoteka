import { useToday } from '../../app/context';
import { dayText, inDays } from '../../shared/domain/schedule';
import { cx } from '../../shared/lib/cx';
import type { Episode } from '../../shared/tmdb/window';
import { Part } from './Part';

/**
 * «Новые серии» сериала, который ещё идёт: серии впереди одним столбцом, ближайшая первой и
 * светлее, у каждой день и сколько до него; сезон — в заголовке. Названий нет: у серии впереди
 * TMDB не знает их по-русски, и ответ окна их не хранит. Дни — от TMDB, по первому показу там, где
 * сериал снимают. Серий впереди нет — нет и раздела.
 */
export function Schedule(props: { episodes: readonly Episode[] }) {
  const today = useToday();
  const first = props.episodes[0];
  if (!first) return null;
  const oneSeason = props.episodes.every((e) => e.season === first.season);
  return (
    <Part name="Новые серии" season={oneSeason ? first.season : undefined}>
      <ul className="max-w-[420px]">
        {props.episodes.map((e, i) => (
          <li
            key={`${e.season}-${e.episode}`}
            className={cx(
              'flex items-baseline justify-between gap-4 border-b border-mauve-800 py-2 text-sm lg:text-[15px] tv:text-lg',
              i === 0 ? 'font-medium text-mauve-50' : 'text-mauve-200',
            )}
          >
            <span>
              <span className="whitespace-nowrap">
                {oneSeason
                  ? `${e.episode} серия`
                  : `Сезон ${e.season}, серия ${e.episode}`}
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
              <span className="text-mauve-400"> · {inDays(e.date, today)}</span>
            </span>
          </li>
        ))}
      </ul>
    </Part>
  );
}
