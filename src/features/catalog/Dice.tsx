import { Dices } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { useCatalog, useCatalogPlace } from '../../app/context';
import { titleTo, useOpen } from '../../app/overlay';
import { roll } from '../../shared/domain/dice';
import { visibleItems } from '../../shared/domain/filters';
import { listOf } from '../../shared/domain/place';
import type { Item } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';

/**
 * The dice: opens the window of one of the titles at random, never the same twice in a row.
 * With a label, a button with words (the home page); without, the icon alone. Nothing to
 * roll from: no button.
 */
export function Dice(props: {
  items: readonly Item[];
  label?: ReactNode;
  className?: string;
}) {
  const open = useOpen();
  const last = useRef<string>(undefined);
  if (!props.items.length) return null;
  return (
    <button
      type="button"
      aria-label={props.label ? undefined : 'Случайная запись'}
      title={props.label ? undefined : 'Случайная запись'}
      className={cx(
        'h-10 flex-none items-center justify-center gap-2 rounded-xl text-[15px] font-bold whitespace-nowrap text-mauve-100 active:scale-[0.96] motion-safe:transition-transform',
        props.label
          ? 'bg-mauve-800 px-3.5 hover:bg-mauve-700'
          : 'w-10 text-mauve-300 hover:bg-mauve-800 hover:text-mauve-100',
        props.className ?? 'inline-flex',
      )}
      onClick={() => {
        const item = roll(props.items, Math.random, last.current);
        if (!item) return;
        last.current = item.id;
        open(titleTo(item), item);
      }}
    >
      <Dices aria-hidden="true" size={20} strokeWidth={2.2} />
      {props.label}
    </button>
  );
}

/** The dice of the list on screen: what the list shows, its type and tags counted. None elsewhere. */
export function ListDice(props: { className?: string }) {
  const { catalog } = useCatalog();
  const place = useCatalogPlace();
  if (!listOf(place)) return null;
  return (
    <Dice
      items={visibleItems(catalog, place.view)}
      className={props.className}
    />
  );
}
