import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useNeighbours } from '../../app/overlay';
import { cx } from '../../shared/lib/cx';

const ARROW =
  'grid size-[34px] flex-none place-items-center rounded-[9px] text-mauve-100 hover:bg-mauve-800 active:scale-[0.97] motion-safe:transition-transform';
/** The place of an arrow the list's end has none for: the other one and the count stay still. */
const NONE = 'grid size-[34px] flex-none place-items-center text-mauve-700';

/** An arrow of the plate: a button to the neighbour, a dim mark at the list's end. */
function Arrow(props: {
  to: string | undefined;
  next?: boolean;
  go(to: string): void;
  ahead(to: string): void;
}) {
  const { to, go, ahead } = props;
  const Icon = props.next ? ChevronRight : ChevronLeft;
  if (!to) {
    return (
      <span aria-hidden="true" className={NONE}>
        <Icon size={18} strokeWidth={2.2} />
      </span>
    );
  }
  return (
    <button
      type="button"
      aria-label={props.next ? 'Следующая в списке' : 'Предыдущая в списке'}
      onPointerEnter={() => ahead(to)}
      onFocus={() => ahead(to)}
      onClick={() => go(to)}
      className={ARROW}
    >
      <Icon size={18} strokeWidth={2.2} aria-hidden="true" />
    </button>
  );
}

/**
 * The arrows to the neighbours of the list the window was opened from, and the title's
 * place in it («3 из 40», a computer), on one plate: they are read over any frame. A
 * neighbour opens in place of this window, so «Назад» and Esc still close it. Nothing for
 * a window no list opened; at an end of the list its arrow is a dim mark, not a button.
 * A neighbour starts loading under the pointer or the focus, as a card's window does.
 */
export function Neighbours(props: { id: string; className?: string }) {
  const { neighbours, go, ahead } = useNeighbours(props.id);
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
      <Arrow to={neighbours.prev} go={go} ahead={ahead} />
      <span className="hidden min-w-14 px-1 text-center text-sm font-semibold text-mauve-100 tabular-nums lg:inline">
        {neighbours.at} из {neighbours.of}
      </span>
      <Arrow to={neighbours.next} next go={go} ahead={ahead} />
    </div>
  );
}
