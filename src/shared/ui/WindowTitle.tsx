import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { useSheetNav } from '../../app/nav';

/**
 * (Tailwind puts min-[1440px] before lg in the CSS: the lg rule stops at 1439 px.)
 * The header's columns: the poster as wide as a card when five stand in a row (as in the
 * list if more fit); on a tablet the list's grid, on a phone its three columns.
 */
export const WINDOW_HEADER =
  'relative z-[3] grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4 max-[480px]:grid-cols-3 max-[480px]:gap-2.5 lg:max-[1439px]:grid-cols-[repeat(auto-fill,minmax(min(200px,calc((100%_-_80px)/5)),1fr))] lg:gap-5 min-[1440px]:grid-cols-[repeat(auto-fill,minmax(min(240px,calc((100%_-_80px)/5)),1fr))]';

export const WINDOW_POSTER_SIZES =
  '(min-width: 1440px) 254px, (min-width: 1024px) 212px, (min-width: 481px) 240px, 33vw';

/** «№ 21 в топ-250»: a round plate, no accent; a screen reader hears the place. */
export function TopPlate(props: { place: number; className?: string }) {
  return (
    <span
      className={`h-[30px] flex-none items-center gap-1.5 rounded-full border border-mauve-700 bg-mauve-950/70 px-[11px] text-sm font-bold whitespace-nowrap text-mauve-50 tabular-nums ${props.className ?? 'inline-flex'}`}
    >
      <span aria-hidden="true">
        №&nbsp;{props.place}{' '}
        <small className="text-xs font-bold text-mauve-400">в топ-250</small>
      </span>
      <span className="sr-only">{props.place}-е место в топ-250 TMDB</span>
    </span>
  );
}

/**
 * The top row of a window: «←» one step back, the title in the size of the logo (on its
 * line on a computer), the place in TMDB's 250 best on a computer, `end` at the right.
 */
export function WindowTitle(props: {
  id: string;
  title: string;
  top?: number | null;
  end?: ReactNode;
}) {
  const nav = useSheetNav();
  return (
    <div className="relative z-[3] mb-4 flex items-start gap-3 lg:-mt-1.5 lg:mb-0 lg:min-h-9 lg:items-center">
      <button
        type="button"
        aria-label="Назад"
        onClick={() => (nav.depth > 0 ? nav.back() : void nav.close())}
        className="grid size-10 flex-none place-items-center rounded-[10px] border border-mauve-800 bg-mauve-950/60 text-mauve-200 active:scale-[0.97] motion-safe:transition-transform lg:size-9"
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
        <TopPlate place={props.top} className="hidden lg:inline-flex" />
      ) : null}
      {props.end && <div className="ml-auto flex-none">{props.end}</div>}
    </div>
  );
}
