import { ExternalLink } from 'lucide-react';
import type { ReactNode } from 'react';

/** Кнопка в шапке окна: «Трейлер», ссылка наружу. Плашка без рамки, как «# 21 в топе фильмов». */
export const CHIP =
  'inline-flex h-9 flex-none items-center gap-1.5 rounded-full bg-mauve-800/80 px-3.5 text-sm font-semibold text-mauve-50 no-underline hover:bg-mauve-700 active:scale-[0.97] motion-safe:transition-transform';

/** «IMDb ↗», «HDRezka ↗»: ссылка с сайта, в новой вкладке. */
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
