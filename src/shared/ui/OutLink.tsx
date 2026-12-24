import { ExternalLink } from 'lucide-react';
import type { ReactNode } from 'react';

/** A chip of a window's header: the score, «Трейлер», a link out. */
export const CHIP =
  'inline-flex h-8 items-center gap-[5px] rounded-full border border-mauve-800 bg-mauve-900 px-3 text-sm font-medium text-mauve-50 no-underline hover:bg-mauve-800 active:scale-[0.97] motion-safe:transition-transform';

/** «IMDb ↗», «HDRezka ↗»: a link out of the site, in a new tab. */
export function OutLink(props: { href: string; children: ReactNode }) {
  return (
    <a
      href={props.href}
      target="_blank"
      rel="noopener noreferrer"
      className={CHIP}
    >
      {props.children}
      <ExternalLink
        size={14}
        strokeWidth={2.6}
        aria-hidden="true"
        className="flex-none text-mauve-400"
      />
    </a>
  );
}
