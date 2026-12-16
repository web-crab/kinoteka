import { cx } from '../../shared/lib/cx';

/**
 * A big title over cards: a list, or a part of the search results, and how many titles it
 * shows. It copies the logo's size and type; the first one on a computer stands on the
 * logo's line (main's pt-5 = the left column's py-5).
 */
export function PlaceTitle(props: {
  name: string;
  count?: number;
  id?: string;
  className?: string;
}) {
  return (
    <h2
      id={props.id}
      className={cx(
        'm-0 mb-5 font-display text-2xl leading-[1.05] font-bold tracking-[-0.01em]',
        props.className,
      )}
    >
      {props.name}
      {props.count !== undefined && (
        <>
          {' '}
          <span className="text-accent">{props.count}</span>
        </>
      )}
    </h2>
  );
}
