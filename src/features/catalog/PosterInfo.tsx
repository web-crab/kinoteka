import { Hash, Star } from 'lucide-react';
import type { Card } from '../../shared/domain/card';
import type { CardNews } from '../../shared/follow/text';
import { cx } from '../../shared/lib/cx';
import { Laurels } from '../../shared/ui/Laurels';
import { ON_POSTER_EDGE, ON_POSTER_SHADOW } from './CardCorner';

/** С этой оценки звезда коралловая; ниже — серая. */
export const GOOD = 7;

/** Плашка 22 px, середина в 17 px от верха постера: значок уголка на той же линии. */
const CHIP_SHAPE = cx(
  'flex items-center gap-1 rounded-full px-2 py-[3px] text-xs tabular-nums',
  ON_POSTER_SHADOW,
);
const CHIP = cx(
  'bg-mauve-950/85 font-medium text-mauve-50',
  CHIP_SHAPE,
  ON_POSTER_EDGE,
);

/**
 * Плашка новости «Ждётся»: на постере карточки и на слайде карусели. Та же, что у оценки, а новое
 * залито коралловым с тёмным текстом, как уголок и кнопки.
 */
export function NewsBadge({
  news,
  className,
}: {
  news: CardNews;
  className?: string;
}) {
  return (
    <span
      className={cx(
        news.tone === 'new'
          ? cx('bg-accent font-semibold text-mauve-950', CHIP_SHAPE)
          : CHIP,
        className,
      )}
    >
      {news.badge}
    </span>
  );
}

/**
 * Что лежит на постере карточки: слева вверху оценка (приглушённое «—», если записи нет в
 * памяти) и место среди 250 лучших своего типа (IMDb), под ними плашка новости «Ждётся»
 * (справа вверху — уголок, `CardCorner`, в ряд с оценкой она не встаёт); слева внизу награды:
 * победы всех премий между лаврами или серым номинации ничего не выигравшего. Чтение с экрана
 * слышит оценку, место, плашку и награды.
 */
export function PosterInfo(props: { card: Card }) {
  const { rating, top, awards, news } = props.card;
  const badge = news?.badge;
  const heard = (
    <span className="sr-only">
      {typeof rating === 'number' && `рейтинг ${rating.toFixed(1)} `}
      {rating === null && 'без оценки '}
      {top && `№ ${top} в топе `}
      {badge && `${badge} `}
      {awards?.text}
    </span>
  );
  return (
    <>
      {heard}
      {(rating !== undefined || top || badge) && (
        <span
          aria-hidden="true"
          className="absolute top-1.5 left-1.5 z-[1] flex flex-col items-start gap-1"
        >
          {(rating !== undefined || top) && (
            <span className="flex gap-1">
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
          {badge && <NewsBadge news={news} />}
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
