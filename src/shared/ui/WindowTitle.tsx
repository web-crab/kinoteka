import { Hash } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import type { KindFilter } from '../domain/types';
import { cx } from '../lib/cx';
import { GRID } from './grid';
import { titleSize } from './titleSize';

/**
 * Колонки шапки окна — сетка карточек под ней: постер в первой колонке, шириной с карточку,
 * остальное рядом. Выше карточек под шапкой: над ними висит меню тегов, а вуаль открытой
 * записи — z-3.
 */
export const WINDOW_HEADER = `relative z-[4] ${GRID}`;

/**
 * Правая часть шапки. На компьютере это колонка рядом с постером, на телефоне её части
 * стоят прямо в сетке: название над постером, сведения рядом с ним, остальное под ним.
 */
export const WINDOW_SIDE =
  'contents lg:col-[2/-1] lg:flex lg:min-w-0 lg:flex-col';

/**
 * Строка сведений под названием: на компьютере куски в ряд, на телефоне столбиком. Не шире
 * тёмной части кадра: на светлом снегу слов не прочесть.
 */
export const WINDOW_FACTS =
  'flex min-w-0 flex-col gap-1.5 text-sm leading-snug text-mauve-200 lg:flex-row lg:flex-wrap lg:max-w-[38rem] lg:items-baseline lg:gap-x-5 lg:gap-y-1 lg:text-base @min-[1400px]:max-w-[52rem] @min-[1400px]:text-lg';

/** Место в топ-250: своего типа или соседнего, если TMDB считает тип иначе. */
export interface TopRef {
  place: number;
  kind: KindFilter;
  id: number;
}

/**
 * «# 21 в топ-250», «#» коралловый; программа чтения с экрана слышит место. Ссылка: топ
 * шагом истории над окном, прокрученный к записи.
 */
export function TopPlate(props: { top: TopRef }) {
  const { place, kind, id } = props.top;
  return (
    <Link
      to="/"
      search={{ top: kind }}
      hash={`tmdb-${id}`}
      hashScrollIntoView={{ block: 'center' }}
      className="inline-flex h-9 flex-none items-center gap-1.5 rounded-full bg-mauve-800/80 px-3.5 text-sm font-semibold whitespace-nowrap text-mauve-50 tabular-nums no-underline hover:bg-mauve-700 active:scale-[0.97] motion-safe:transition-transform"
    >
      <span aria-hidden="true" className="inline-flex items-center gap-1">
        <Hash size="0.9em" strokeWidth={3} className="flex-none text-accent" />
        {place}{' '}
        <small className="text-sm font-medium text-mauve-300">в топ-250</small>
      </span>
      <span className="sr-only">{place}-е место в топ-250 IMDb</span>
    </Link>
  );
}

/**
 * Название в шапке окна: самое крупное на экране (`titleSize`), справа от него `end`. На
 * телефоне — строкой над постером, на компьютере — первым в колонке рядом с ним.
 */
export function WindowTitle(props: {
  id: string;
  title: string;
  end?: ReactNode;
}) {
  return (
    <div className="col-span-full mb-1.5 flex min-w-0 items-start gap-3 max-lg:order-first lg:mb-0 lg:gap-5">
      <h2
        id={props.id}
        tabIndex={-1}
        className={cx(
          'm-0 min-w-0 flex-1 font-display leading-[1.08] font-bold tracking-[-0.02em] break-words hyphens-auto text-mauve-50 outline-none',
          titleSize(props.title),
        )}
      >
        {props.title}
      </h2>
      {props.end && <div className="flex-none">{props.end}</div>}
    </div>
  );
}
