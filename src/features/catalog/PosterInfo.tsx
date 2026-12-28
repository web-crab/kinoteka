import { Hash, Star } from 'lucide-react';
import type { Card } from '../../shared/domain/card';
import { cx } from '../../shared/lib/cx';
import { Laurels } from '../../shared/ui/Laurels';
import { ON_POSTER_EDGE, ON_POSTER_SHADOW } from './CardCorner';

/** С этой оценки звезда коралловая, ниже — серая. */
export const GOOD = 7;

/** Плашка: 22 px, середина в 17 px от верха постера — на одной линии со значком уголка. */
const CHIP = cx(
  'flex items-center gap-1 rounded-full bg-mauve-950/85 px-2 py-[3px] text-xs font-medium text-mauve-50 tabular-nums',
  ON_POSTER_SHADOW,
  ON_POSTER_EDGE,
);

/**
 * Что лежит на постере карточки: слева вверху оценка (приглушённое «—», если в памяти записи
 * нет) и место среди 250 лучших своего типа (IMDb), слева внизу награды: победы всех премий
 * между лавровыми ветвями, а у записи без побед — серым номинации; справа вверху — уголок
 * (`CardCorner`). Программа чтения с экрана слышит оценку, место и награды.
 */
export function PosterInfo(props: { card: Card }) {
  const { rating, top, awards } = props.card;
  const heard = [
    typeof rating === 'number' && `рейтинг ${rating.toFixed(1)}`,
    rating === null && 'без оценки',
    top && `№ ${top} в топе`,
    awards?.text,
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <>
      <span className="sr-only">{heard}</span>
      {(rating !== undefined || top) && (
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
          {top && (
            <span className={CHIP}>
              <Hash
                size="0.9em"
                strokeWidth={3}
                className="flex-none text-accent"
              />
              {top}
            </span>
          )}
        </span>
      )}
      {awards && (
        <span
          aria-hidden="true"
          className={cx('absolute bottom-1.5 left-1.5 z-[1]', CHIP)}
        >
          <Laurels nomination={!awards.won}>{awards.count}</Laurels>
        </span>
      )}
    </>
  );
}
