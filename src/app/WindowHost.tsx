import {
  Outlet,
  useChildMatches,
  useElementScrollRestoration,
} from '@tanstack/react-router';
import { Suspense } from 'react';
import { Window } from '../shared/ui/Window';
import { useOverlay } from './overlay';

const SCROLL_ID = 'window';

/**
 * The window of the address's film, series or person: one panel for every window route, so
 * the focus returns to the card that opened the first of them. Back on a step of history,
 * the window is scrolled as it was left there.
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
      // The tag menu goes first, wherever the focus is (it may fall to the page).
      onEscape={() => (nav.menu ? nav.popMenu() : void nav.close())}
    >
      <Suspense>
        <Outlet />
      </Suspense>
    </Window>
  );
}
