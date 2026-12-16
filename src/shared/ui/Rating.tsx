import { Star } from 'lucide-react';
import { cx } from '../lib/cx';

/** TMDB's score: a quiet star and the number, read out as «рейтинг 8.2». */
export function Rating(props: { value: number; className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex flex-none items-center gap-1 font-semibold text-mauve-300 tabular-nums',
        props.className,
      )}
    >
      <Star
        aria-hidden="true"
        size="0.85em"
        strokeWidth={2.2}
        className="fill-current text-mauve-400"
      />
      <span className="sr-only">рейтинг</span> {props.value.toFixed(1)}
    </span>
  );
}
