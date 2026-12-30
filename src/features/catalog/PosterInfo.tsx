import { Hash, Star } from 'lucide-react';
import type { Awards } from '../../shared/domain/awards';
import type { Card } from '../../shared/domain/card';
import { cx } from '../../shared/lib/cx';
import { Laurels } from '../../shared/ui/Laurels';
import { ON_POSTER_EDGE, ON_POSTER_SHADOW } from './CardCorner';

/** С этой оценки звезда коралловая; ниже — серая. */
export const GOOD = 7;

/**
 * Плашка 22 px, середина в 17 px от верха постера: значок уголка на той же линии. На телефоне
 * поля уже: иначе в ряду полки место из трёх цифр уходило под уголок. На широкой странице, с
 * того же шага, что подпись карточки (`CARD_NAME`), — 28 и 22 px: с дивана оценка была самым
 * мелким на экране.
 */
const CHIP = cx(
  'flex items-center gap-1 rounded-full bg-mauve-950/85 px-1.5 py-[3px] text-xs font-medium text-mauve-50 tabular-nums @min-[444px]:px-2 @min-[1400px]:gap-[5px] @min-[1400px]:px-2.5 @min-[1400px]:py-1 @min-[1400px]:text-[15px] @min-[1400px]:leading-5',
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
      className={cx(
        'absolute bottom-1.5 left-1.5 z-[1] @min-[1400px]:bottom-2 @min-[1400px]:left-2',
        CHIP,
      )}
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
            'absolute top-1.5 left-1.5 z-[1] flex flex-wrap gap-1 @min-[1400px]:top-2 @min-[1400px]:left-2',
            // До уголка (34 px, на широкой странице 44): на узкой карточке телефона место встаёт
            // под оценку, а не под него. Без списка уголка нет, и они в ряд.
            corner && 'right-[38px] @min-[1400px]:right-12',
          )}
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
