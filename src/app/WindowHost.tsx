import {
  Outlet,
  useChildMatches,
  useElementScrollRestoration,
} from '@tanstack/react-router';
import { Window } from '../shared/ui/Window';
import { useOverlay } from './overlay';

const SCROLL_ID = 'window';

/**
 * The window of the address's film, series or person: one panel for every window route, so
 * the focus returns to the card that opened the first of them. Esc is one step back, as the
 * browser's «Назад»; back on a step, the window is scrolled as it was left there.
 */
export function WindowHost() {
  const nav = useOverlay();
  const shown = useChildMatches({ select: (m) => m[0]?.id ?? '' });
  const scrolled = useElementScrollRestoration({ id: SCROLL_ID })?.scrollY;
  return (
    <Window
      labelledBy="window-title"
      resetKey={shown}
      scrollId={SCROLL_ID}
      startAt={scrolled ?? 0}
      onEscape={nav.back}
    >
      <Outlet />
    </Window>
  );
}
