import { Link } from '@tanstack/react-router';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { neighboursOf, titleOfId, titleTo } from '../../app/pages';
import { cx } from '../../shared/lib/cx';
import { TOOL } from '../../shared/ui/buttonClass';

const ARROW =
  'grid size-[34px] flex-none place-items-center rounded-[9px] hover:bg-mauve-50/15 active:scale-[0.97] motion-safe:transition-transform';
/** Место стрелки, которой на краю списка нет: другая и счётчик не сдвигаются. */
const NONE = 'grid size-[34px] flex-none place-items-center text-mauve-50/35';

/** Стрелка плашки: ссылка на соседа, на краю списка — тусклый знак. */
function Arrow(props: {
  to: string | undefined;
  next?: boolean;
  list: readonly string[] | undefined;
}) {
  const { to } = props;
  const Icon = props.next ? ChevronRight : ChevronLeft;
  if (!to) {
    return (
      <span aria-hidden="true" className={NONE}>
        <Icon size={18} strokeWidth={2.2} />
      </span>
    );
  }
  return (
    <Link
      {...titleTo(titleOfId(to))}
      state={({ visit }) => ({ list: props.list, visit })}
      replace
      preload="intent"
      aria-label={props.next ? 'Следующая в списке' : 'Предыдущая в списке'}
      className={ARROW}
    >
      <Icon size={18} strokeWidth={2.2} aria-hidden="true" />
    </Link>
  );
}

/**
 * Стрелки к соседям списка, из которого открыта страница, и место записи в нём («3 из 40», на
 * компьютере) на одной стеклянной плашке: видны на любом кадре. Сосед открывается вместо этой
 * страницы, поэтому «Назад» по-прежнему ведёт в список. У открытой не из списка их нет; на
 * краю списка стрелка — тусклый знак, а не ссылка.
 */
export function Neighbours(props: {
  id: string;
  list: readonly string[] | undefined;
  className?: string;
}) {
  const { list } = props;
  const neighbours = neighboursOf(list, props.id);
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
      <Arrow to={neighbours.prev} list={list} />
      <span className="hidden min-w-14 px-1 text-center text-sm font-semibold tabular-nums lg:inline">
        {neighbours.at} из {neighbours.of}
      </span>
      <Arrow to={neighbours.next} next list={list} />
    </div>
  );
}
