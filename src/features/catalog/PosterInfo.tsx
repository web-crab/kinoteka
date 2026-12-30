import { Hash, Star } from 'lucide-react';
import type { Awards } from '../../shared/domain/awards';
import type { Card } from '../../shared/domain/card';
import { cx } from '../../shared/lib/cx';
import { Laurels } from '../../shared/ui/Laurels';
import { ON_POSTER_EDGE, ON_POSTER_SHADOW } from './CardCorner';

/** С этой оценки звезда коралловая; ниже — серая. */
export const GOOD = 7;

/** Плашка 22 px, середина в 17 px от верха постера: значок уголка на той же линии. */
const CHIP = cx(
  'flex items-center gap-1 rounded-full bg-mauve-950/85 px-2 py-[3px] text-xs font-medium text-mauve-50 tabular-nums',
  ON_POSTER_SHADOW,
  ON_POSTER_EDGE,
);

/**
 * Награды в левом нижнем углу постера или фото: победы всех премий между лаврами или серым
 * номинации ничего не выигравшего. Программе чтения с экрана их называет карточка.
 */
export function AwardsChip(props: { awards: Awards }) {
  const { won, count } = props.awards;
  return (
    <span
      aria-hidden="true"
      className={cx('absolute bottom-1.5 left-1.5 z-[1]', CHIP)}
    >
      <Laurels nomination={!won}>{count}</Laurels>
    </span>
  );
}

/**
 * Что лежит на постере карточки: слева вверху оценка (приглушённое «—», если записи нет в
 * памяти) и место среди 250 лучших своего типа (IMDb), справа вверху — уголок (`CardCorner`);
 * слева внизу награды (`AwardsChip`). Чтение с экрана слышит оценку, место и награды.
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
          // До уголка (34 px): на узкой карточке телефона место встаёт под оценку, а не под него.
          className="absolute top-1.5 right-[38px] left-1.5 z-[1] flex flex-wrap gap-1"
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
      {awards && <AwardsChip awards={awards} />}
    </>
  );
}
