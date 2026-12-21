import { ArrowLeft, Hash } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useRouter } from '@tanstack/react-router';
import { back } from '../../app/overlay';
import type { KindFilter } from '../domain/types';
import { GRID } from './grid';

/**
 * The header's columns: the grid of cards under it, the poster in its first column as
 * wide as a card, the rest beside it. Over the cards below it: the tag menu hangs over
 * them, and the «Вы здесь» veil is z-3.
 */
export const WINDOW_HEADER = `relative z-[4] ${GRID}`;

/** A title's place among the 250 best: of its type, or the other of its kind on TMDB. */
export interface TopRef {
  place: number;
  kind: KindFilter;
  id: number;
}

/**
 * «# 21 в топ-250»: a round plate, the «#» in the accent; a screen reader hears the place.
 * A link: the top a step of history above the window, scrolled to the title.
 */
export function TopPlate(props: { top: TopRef; className?: string }) {
  const { place, kind, id } = props.top;
  return (
    <Link
      to="/"
      search={{ top: kind }}
      hash={`tmdb-${id}`}
      hashScrollIntoView={{ block: 'center' }}
      className={`h-8 flex-none items-center gap-1.5 rounded-full border border-mauve-800 bg-mauve-950/85 px-3 text-sm font-bold whitespace-nowrap text-mauve-50 tabular-nums hover:bg-mauve-800 active:scale-[0.97] motion-safe:transition-transform ${props.className ?? 'inline-flex'}`}
    >
      <span aria-hidden="true" className="inline-flex items-center gap-1">
        <Hash size="0.9em" strokeWidth={3} className="flex-none text-accent" />
        {place}{' '}
        <small className="text-xs font-bold text-mauve-400">в топ-250</small>
      </span>
      <span className="sr-only">{place}-е место в топ-250 IMDb</span>
    </Link>
  );
}

/**
 * The top row of a window: «←» one step back, the title in the size of the logo (on its
 * line on a computer), the place in the 250 best (IMDb) on a computer — of its type, or the other
 * of its kind on TMDB — `end` at the right.
 */
export function WindowTitle(props: {
  id: string;
  title: string;
  top?: TopRef | null;
  end?: ReactNode;
}) {
  const router = useRouter();
  return (
    <div className="relative z-[3] mb-5 flex items-start gap-3 lg:-mt-1.5 lg:mb-0 lg:items-center">
      <button
        type="button"
        aria-label="Назад"
        onClick={() => back(router)}
        className="grid size-10 flex-none place-items-center rounded-[10px] border border-mauve-800 bg-mauve-950/85 text-mauve-100 active:scale-[0.97] motion-safe:transition-transform"
      >
        <ArrowLeft size={18} strokeWidth={2.2} aria-hidden="true" />
      </button>
      <h2
        id={props.id}
        tabIndex={-1}
        className="m-0 mt-1.5 min-w-0 font-display text-2xl leading-[1.05] font-bold tracking-[-0.01em] outline-none lg:mt-0"
      >
        {props.title}
      </h2>
      {props.top ? (
        <TopPlate top={props.top} className="hidden lg:inline-flex" />
      ) : null}
      {props.end && <div className="ml-auto flex-none">{props.end}</div>}
    </div>
  );
}
