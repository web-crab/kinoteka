import { Dices } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { titleTo, useOpen } from '../../app/overlay';
import { roll } from '../../shared/domain/dice';
import type { Item } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';

/**
 * The dice: opens the window of one of the titles at random, never the same twice in a row.
 * The home page's, over «Напотом». Nothing to roll from: no button.
 */
export function Dice(props: {
  items: readonly Item[];
  label: ReactNode;
  className?: string;
}) {
  const open = useOpen();
  const last = useRef<string>(undefined);
  if (!props.items.length) return null;
  return (
    <button
      type="button"
      className={cx(
        'h-10 flex-none items-center justify-center gap-2 rounded-xl bg-mauve-800 px-3.5 text-[15px] font-bold whitespace-nowrap text-mauve-100 hover:bg-mauve-700 active:scale-[0.96] motion-safe:transition-transform',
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
