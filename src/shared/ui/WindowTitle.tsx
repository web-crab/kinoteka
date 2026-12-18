import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { useSheetNav } from '../../app/nav';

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
