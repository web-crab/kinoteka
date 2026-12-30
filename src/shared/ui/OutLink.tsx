import { ExternalLink } from 'lucide-react';
import type { ReactNode } from 'react';
import { CHIP } from './buttonClass';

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
        size="1em"
        strokeWidth={2.6}
        aria-hidden="true"
        className="flex-none text-mauve-400"
      />
    </a>
  );
}
