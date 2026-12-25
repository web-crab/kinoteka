import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useNeighbours } from '../../app/overlay';
import { cx } from '../../shared/lib/cx';
import { TOOL } from '../../shared/ui/buttonClass';

const ARROW =
  'grid size-[34px] flex-none place-items-center rounded-[9px] hover:bg-mauve-800 hover:text-mauve-50 active:scale-[0.97] motion-safe:transition-transform';
/** Место стрелки, которой на краю списка нет: другая и счётчик не сдвигаются. */
const NONE = 'grid size-[34px] flex-none place-items-center text-mauve-600';

/** Стрелка плашки: кнопка к соседу, на краю списка — тусклый знак. */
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
 * Стрелки к соседям списка, из которого открыто окно, и место записи в нём («3 из 40», на
 * компьютере) на одной плашке, как ряд списков: видны на любом кадре. Сосед открывается на месте
 * этого окна, поэтому «Назад» и Esc по-прежнему закрывают его. У окна не из списка их нет;
 * на краю списка стрелка — тусклый знак, а не кнопка. Сосед начинает грузиться от наведения
 * или фокуса, как окно карточки.
 */
export function Neighbours(props: { id: string; className?: string }) {
  const { neighbours, go, ahead } = useNeighbours(props.id);
  if (!neighbours) return null;
  return (
    <div
      role="group"
      aria-label="Соседние в списке"
      className={cx(
        TOOL,
        'flex flex-none items-center p-[3px]',
        props.className,
      )}
    >
      <Arrow to={neighbours.prev} go={go} ahead={ahead} />
      <span className="hidden min-w-14 px-1 text-center text-sm font-semibold tabular-nums lg:inline">
        {neighbours.at} из {neighbours.of}
      </span>
      <Arrow to={neighbours.next} next go={go} ahead={ahead} />
    </div>
  );
}
