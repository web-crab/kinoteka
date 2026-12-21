import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useEffectEvent } from 'react';
import { useNeighbours } from '../../app/overlay';
import { cx } from '../../shared/lib/cx';

const ARROW =
  'grid size-10 flex-none place-items-center rounded-[10px] border border-mauve-800 bg-mauve-950/85 text-mauve-100 hover:bg-mauve-800 active:scale-[0.97] motion-safe:transition-transform';

/**
 * The arrows to the neighbours of the list the window was opened from, and the title's
 * place in it («3 из 40», a computer): a neighbour opens in place of this window, so
 * «Назад» and Esc still close it. Nothing for a window no list opened; at an end of the
 * list its arrow is left out; on a computer an empty place keeps the other one still. The neighbours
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
      className={cx('flex flex-none items-center gap-1.5', props.className)}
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
        <span aria-hidden="true" className="size-10 flex-none max-lg:hidden" />
      )}
      <span className="hidden min-w-14 text-center text-sm font-bold text-mauve-400 tabular-nums lg:inline">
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
        <span aria-hidden="true" className="size-10 flex-none max-lg:hidden" />
      )}
    </div>
  );
}
