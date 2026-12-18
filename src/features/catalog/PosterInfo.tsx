import { Star } from 'lucide-react';
import {
  awardText,
  genresText,
  seasonsText,
} from '../../shared/domain/titleMeta';
import { fmtRuntime } from '../../shared/tmdb/map';
import { cx } from '../../shared/lib/cx';
import type { CardInfo } from './useCardInfo';

/** From this score up the star is in the accent colour; below it is grey. */
const GOOD = 7;

const CHIP =
  'flex items-center gap-1 rounded-full bg-mauve-950/85 px-2 py-[3px] text-xs font-bold text-mauve-50 tabular-nums max-[480px]:px-1.5 max-[480px]:py-0.5 max-[480px]:text-[11px]';

/** A trophy in the manner of the filled star: one round shape, no thin details. */
function Cup() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="0.9em"
      height="0.9em"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-accent"
    >
      <path d="M7 4h10v4.5a5 5 0 0 1-10 0z" />
      <path
        d="M7 6.5H5.5a2 2 0 0 0 0 4h1.8M17 6.5h1.5a2 2 0 0 1 0 4h-1.8M12 13.5V17"
        fill="none"
      />
      <rect x="8.5" y="18.5" width="7" height="1.5" rx="0.75" />
    </svg>
  );
}

/**
 * What sits on a card's poster: at the upper left the score and a won award, at the
 * upper right (on a phone, where the row is too narrow, the lower right) the place among
 * TMDB's 250 best; on hover or remote focus a panel with the
 * genres and a film's runtime or a series' seasons and episodes. A screen reader hears
 * the score, the place and the award.
 */
export function PosterInfo(props: { info: CardInfo }) {
  const { rating, top, award } = props.info;
  const won = award?.won ? award : null;
  return (
    <>
      <span className="sr-only">
        {rating !== null && `рейтинг ${rating.toFixed(1)} `}
        {top && `№ ${top} в топе TMDB `}
        {award && awardText(award)}
      </span>
      {(rating !== null || won) && (
        <span
          aria-hidden="true"
          className="absolute top-1.5 left-1.5 z-[1] flex gap-1"
        >
          {rating !== null && (
            <span className={CHIP}>
              <Star
                size="0.9em"
                strokeWidth={2.2}
                className={cx(
                  'fill-current',
                  rating < GOOD ? 'text-mauve-400' : 'text-accent',
                )}
              />
              {rating.toFixed(1)}
            </span>
          )}
          {won && (
            <span className={CHIP}>
              <Cup />
              {won.count}
            </span>
          )}
        </span>
      )}
      {top && (
        <span
          aria-hidden="true"
          className={`absolute top-1.5 right-1.5 z-[1] max-[480px]:top-auto max-[480px]:bottom-1.5 ${CHIP}`}
        >
          № {top}
        </span>
      )}
      <Panel info={props.info} />
    </>
  );
}

function Panel(props: { info: CardInfo }) {
  const { genres, runtime, seasons, episodes } = props.info;
  const genre = genresText(genres);
  const more = seasons ? seasonsText(seasons, episodes) : fmtRuntime(runtime);
  if (!genre && !more) return null;
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] flex translate-y-1 flex-col gap-0.5 rounded-b-xl bg-gradient-to-t from-mauve-950/95 via-mauve-950/70 to-transparent px-2.5 pt-10 pb-2.5 text-[12.5px] leading-snug text-mauve-300 opacity-0 transition-[opacity,translate] duration-[175ms] ease-in-out group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100"
    >
      {genre && <span className="font-bold text-mauve-100">{genre}</span>}
      {more && <span>{more}</span>}
    </span>
  );
}
