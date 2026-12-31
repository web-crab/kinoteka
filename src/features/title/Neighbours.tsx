import { Link } from '@tanstack/react-router';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { neighboursOf, titleOfId, titleTo } from '../../app/pages';
import { cx } from '../../shared/lib/cx';
import { TOOL } from '../../shared/ui/buttonClass';

// Палец: видно 36 px, а нажимается 44 — вверх, вниз и наружу; внутрь некуда, там соседняя.
const ARROW =
  'relative max-lg:after:absolute max-lg:after:-inset-y-1 grid size-9 flex-none place-items-center rounded-full hover:bg-mauve-50/15 active:scale-[0.94] motion-safe:transition-transform tv:size-11';
/** Место стрелки, которой на краю списка нет: другая и счётчик не сдвигаются. */
const NONE =
  'grid size-9 flex-none place-items-center text-mauve-50/35 tv:size-11';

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
  const name = props.next ? 'Следующая в списке' : 'Предыдущая в списке';
  return (
    <Link
      {...titleTo(titleOfId(to))}
      state={{ list: props.list }}
      replace
      preload="intent"
      aria-label={name}
      title={name}
      className={cx(
        ARROW,
        props.next
          ? 'max-lg:after:-right-2 max-lg:after:left-0'
          : 'max-lg:after:right-0 max-lg:after:-left-2',
      )}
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
}) {
  const { list } = props;
  const neighbours = neighboursOf(list, props.id);
  if (!neighbours) return null;
  return (
    <div
      role="group"
      aria-label="Соседние в списке"
      className={cx(TOOL, 'flex flex-none items-center p-0.5')}
    >
      <Arrow to={neighbours.prev} list={list} />
      <span className="hidden min-w-14 px-1 text-center text-sm font-medium tabular-nums lg:inline tv:text-lg">
        {neighbours.at} из {neighbours.of}
      </span>
      <Arrow to={neighbours.next} next list={list} />
    </div>
  );
}
