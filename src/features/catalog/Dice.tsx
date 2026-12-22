import { Dices } from 'lucide-react';
import { useRef } from 'react';
import { useCatalog } from '../../app/context';
import { titleTo, useOpen } from '../../app/overlay';
import { roll } from '../../shared/domain/dice';
import { visibleItems } from '../../shared/domain/filters';
import type { View } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';

const LATER: View = { st: 'later', kd: 'all', tg: [], nt: false };

/**
 * The dice by the logo: opens the window of a title of «Напотом» at random, any type,
 * never the same twice in a row. Nothing in «Напотом»: no dice.
 */
export function Dice(props: { className?: string }) {
  const { catalog } = useCatalog();
  const open = useOpen();
  const last = useRef<string>(undefined);
  const items = visibleItems(catalog, LATER);
  if (!items.length) return null;
  return (
    <button
      type="button"
      aria-label="Случайно"
      title="Случайно из «Напотом»"
      className={cx(
        'group/dice grid size-10 flex-none place-items-center rounded-xl text-mauve-300 hover:bg-mauve-800 hover:text-accent active:scale-[0.92] motion-safe:transition-transform',
        props.className,
      )}
      onClick={() => {
        const item = roll(items, Math.random, last.current);
        if (!item) return;
        last.current = item.id;
        open(titleTo(item), item);
      }}
    >
      <Dices
        aria-hidden="true"
        size={22}
        strokeWidth={2.2}
        className="group-hover/dice:scale-110 group-hover/dice:-rotate-[18deg] motion-safe:transition-transform motion-safe:duration-200"
      />
    </button>
  );
}
