import { useRouter } from '@tanstack/react-router';
import { Dices } from 'lucide-react';
import { useRef } from 'react';
import { useCatalog } from '../../app/context';
import { titleTo, useOpen, windowPath } from '../../app/overlay';
import { roll } from '../../shared/domain/dice';
import { visibleItems } from '../../shared/domain/filters';
import type { View } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';

const LATER: View = { st: 'later', kd: 'all' };

/**
 * Кубик у логотипа: открывает окно случайной записи из «Напотом», любого типа, не ту же
 * дважды подряд и не ту, чьё окно уже открыто. В «Напотом» пусто — кубика нет.
 */
export function Dice(props: { className?: string }) {
  const { catalog } = useCatalog();
  const open = useOpen();
  const router = useRouter();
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
        const { pathname } = router.latestLocation;
        const others = items.filter((i) => windowPath(titleTo(i)) !== pathname);
        const item = roll(others, Math.random, last.current);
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
