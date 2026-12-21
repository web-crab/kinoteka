import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useRouter } from '@tanstack/react-router';
import { back } from '../../app/overlay';
import type { Kind } from '../domain/types';

/**
 * (Tailwind puts min-[1440px] before lg in the CSS: the lg rule stops at 1439 px.)
 * The header's columns: the poster as wide as a card when five stand in a row (as in the
 * list if more fit); on a tablet the list's grid, on a phone its three columns. Over the
 * cards below it: the tag menu hangs over them, and the «Вы здесь» veil is z-3.
 */
export const WINDOW_HEADER =
  'relative z-[4] grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4 max-[480px]:grid-cols-3 max-[480px]:gap-2.5 lg:grid-cols-[repeat(auto-fill,minmax(min(var(--card),calc((100%_-_80px)/5)),1fr))] lg:gap-5';

export const WINDOW_POSTER_SIZES =
  '(min-width: 1440px) 254px, (min-width: 1024px) 212px, (min-width: 481px) 240px, 33vw';

/** A title's place among the 250 best of its type. */
export interface TopRef {
  place: number;
  kind: Kind;
  id: number;
}

/**
 * «№ 21 в топ-250»: a round plate, no accent; a screen reader hears the place. A link: the
 * top a step of history above the window, scrolled to the title.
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
      <span aria-hidden="true">
        №&nbsp;{place}{' '}
        <small className="text-xs font-bold text-mauve-400">в топ-250</small>
      </span>
      <span className="sr-only">{place}-е место в топ-250 IMDb</span>
    </Link>
  );
}

/**
 * The top row of a window: «←» one step back, the title in the size of the logo (on its
 * line on a computer), the place in the 250 best of its type (IMDb) on a computer, `end` at the right.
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
