import { Star } from 'lucide-react';
import { cx } from '../lib/cx';

/** С этой оценки звезда коралловая; ниже — серая, как и там, где оценки нет. */
const GOOD = 7;

/** Звезда перед оценкой IMDb. */
export function RatingStar(props: { rating: number | null; size: string }) {
  const { rating } = props;
  return (
    <Star
      aria-hidden="true"
      size={props.size}
      strokeWidth={1}
      className={cx(
        'flex-none fill-current',
        rating === null || rating < GOOD ? 'text-mauve-400' : 'text-accent',
      )}
    />
  );
}
