import { Hash, Star } from 'lucide-react';
import type { Awards } from '../../shared/domain/awards';
import type { Card } from '../../shared/domain/card';
import { cx } from '../../shared/lib/cx';
import { Laurels } from '../../shared/ui/Laurels';
import { PLATE } from '../../shared/ui/plate';

/** С этой оценки звезда коралловая; ниже — серая. */
export const GOOD = 7;

/**
 * Награды в левом нижнем углу постера или фото: победы всех премий между лаврами или серым
 * номинации ничего не выигравшего. Программе чтения с экрана их называет карточка.
 */
export function AwardsChip(props: { awards: Awards }) {
  const { won, count } = props.awards;
  return (
    <span
      aria-hidden="true"
      className={cx(
        'absolute bottom-1.5 left-1.5 z-[1] tv:bottom-2 tv:left-2',
        PLATE,
      )}
    >
      <Laurels nomination={!won}>{count}</Laurels>
    </span>
  );
}

/**
 * Что лежит на постере карточки (плашки — `PLATE`, их середина на линии значка уголка): слева вверху оценка (приглушённое «—», если записи нет в
 * памяти) и место среди 250 лучших своего типа (IMDb), справа вверху — уголок (`CardCorner`);
 * слева внизу награды (`AwardsChip`). Чтение с экрана слышит оценку, место и награды.
 */
export function PosterInfo(props: { card: Card }) {
  const { rating, top, awards } = props.card;
  // Да или нет, а не сам список: другой список плашек не рисует.
  const corner = props.card.status !== undefined;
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
          className={cx(
            'absolute top-1.5 left-1.5 z-[1] flex flex-wrap gap-1 tv:top-2 tv:left-2',
            // Под уголок (36 px) заходит разве что пустое поле плашки, 8 px, но не цифра: в ряду
            // полки на экране меньше 390 px место встаёт под оценку. Нет уголка — всегда в ряд.
            corner && 'right-7',
          )}
        >
          {rating !== undefined && (
            <span className={PLATE}>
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
            <span className={PLATE}>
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
