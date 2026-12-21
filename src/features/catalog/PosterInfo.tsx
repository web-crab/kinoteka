import { Star } from 'lucide-react';
import type { Card } from '../../shared/domain/card';
import { cx } from '../../shared/lib/cx';
import { Statuette } from '../../shared/ui/Statuette';
import { ON_POSTER_SHADOW } from './CardCorner';

/** From this score up the star is in the accent colour; below it is grey. */
export const GOOD = 7;

/** A plate, 22 px high, its middle 17 px from the poster's top: the corner's icon is on its line. */
const CHIP = cx(
  'flex items-center gap-1 rounded-full bg-mauve-950/85 px-2 py-[3px] text-xs font-bold text-mauve-50 tabular-nums',
  ON_POSTER_SHADOW,
);

/**
 * What sits on a card's poster: at the upper left the score (a muted «—» for a title the
 * memory does not hold) and a won award, at the lower left the place among 250 best of its
 * type (IMDb); the upper right is the corner's (`CardCorner`). A screen reader hears the
 * score, the place and the award.
 */
export function PosterInfo(props: { card: Card }) {
  const { rating, top, award } = props.card;
  const won = award?.won ? award : null;
  const heard = (
    <span className="sr-only">
      {typeof rating === 'number' && `рейтинг ${rating.toFixed(1)} `}
      {rating === null && 'без оценки '}
      {top && `№ ${top} в топе `}
      {award?.text}
    </span>
  );
  return (
    <>
      {heard}
      {(rating !== undefined || won) && (
        <span
          aria-hidden="true"
          className="absolute top-1.5 left-1.5 z-[1] flex gap-1"
        >
          {rating !== undefined && (
            <span className={CHIP}>
              <Star
                size="0.9em"
                strokeWidth={1}
                className={cx(
                  'fill-current',
                  rating === null || rating < GOOD
                    ? 'text-mauve-400'
                    : 'text-accent',
                )}
              />
              {rating === null ? (
                <span className="text-mauve-400">—</span>
              ) : (
                rating.toFixed(1)
              )}
            </span>
          )}
          {won && (
            <span className={CHIP}>
              <Statuette award={won.name} size="1.1em" />
              {won.count}
            </span>
          )}
        </span>
      )}
      {top && (
        <span
          aria-hidden="true"
          className={cx('absolute bottom-1.5 left-1.5 z-[1]', CHIP)}
        >
          № {top}
        </span>
      )}
    </>
  );
}
