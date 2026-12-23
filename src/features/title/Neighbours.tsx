import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useEffectEvent } from 'react';
import { useNeighbours } from '../../app/overlay';
import { cx } from '../../shared/lib/cx';

const ARROW =
  'grid size-[34px] flex-none place-items-center rounded-[9px] text-mauve-100 hover:bg-mauve-800 active:scale-[0.97] motion-safe:transition-transform';
/** The place of an arrow the list's end has none for: the other one and the count stay still. */
const NONE = 'grid size-[34px] flex-none place-items-center text-mauve-700';

/**
 * The arrows to the neighbours of the list the window was opened from, and the title's
 * place in it («3 из 40», a computer): a neighbour opens in place of this window, so
 * «Назад» and Esc still close it. Nothing for a window no list opened; at an end of the
 * list its arrow is a dim mark, not a button. One plate holds the arrows and the count: they
 * are read over any frame. The neighbours
 * load ahead: an arrow shows its window at once.
 */
export function Neighbours(props: { id: string; className?: string }) {
  const { neighbours, go, ahead } = useNeighbours(props.id);
  const prev = neighbours?.prev;
  const next = neighbours?.next;
  const load = useEffectEvent(() => {
    if (prev) ahead(prev);
    if (next) ahead(next);
  });
  useEffect(() => load(), [prev, next]);
  if (!neighbours) return null;
  return (
    <div
      role="group"
      aria-label="Соседние в списке"
      className={cx(
        'flex flex-none items-center rounded-xl border border-mauve-800 bg-mauve-950/90 p-0.5',
        props.className,
      )}
    >
      {prev ? (
        <button
          type="button"
          aria-label="Предыдущая в списке"
          onClick={() => go(prev)}
          className={ARROW}
        >
          <ChevronLeft size={18} strokeWidth={2.2} aria-hidden="true" />
        </button>
      ) : (
        <span aria-hidden="true" className={NONE}>
          <ChevronLeft size={18} strokeWidth={2.2} />
        </span>
      )}
      <span className="hidden min-w-14 px-1 text-center text-sm font-bold text-mauve-100 tabular-nums lg:inline">
        {neighbours.at} из {neighbours.of}
      </span>
      {next ? (
        <button
          type="button"
          aria-label="Следующая в списке"
          onClick={() => go(next)}
          className={ARROW}
        >
          <ChevronRight size={18} strokeWidth={2.2} aria-hidden="true" />
        </button>
      ) : (
        <span aria-hidden="true" className={NONE}>
          <ChevronRight size={18} strokeWidth={2.2} />
        </span>
      )}
    </div>
  );
}
