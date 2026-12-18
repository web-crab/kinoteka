import { Suspense, useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { Window } from '../shared/ui/Window';
import { isSheetPath, isWindowPath, useSheetNav } from './nav';
import { PersonWindow, preloadWindows, TitleWindow } from './windows';

const ROUTE = /^\/(movie|tv|person)\/(\d+)/;

const idle = (run: () => void) =>
  'requestIdleCallback' in window
    ? requestIdleCallback(run)
    : setTimeout(run, 1);

/**
 * The film, series or person of the address in the window. A sheet opened over it (the
 * tags) keeps the window beneath: the last window address is remembered until the catalog.
 */
export function WindowHost() {
  const [location] = useLocation();
  const nav = useSheetNav();
  useEffect(() => {
    idle(() => void preloadWindows());
  }, []);
  const [kept, setKept] = useState<string | null>(null);
  const current = isWindowPath(location) ? location : null;
  if (current !== null && current !== kept) setKept(current);
  if (!isSheetPath(location) && kept !== null) setKept(null);
  const path =
    current ?? (isSheetPath(location) && nav.depth > 1 ? kept : null);
  const m = path ? ROUTE.exec(path) : null;
  return (
    <Window
      open={m !== null}
      labelledBy="window-title"
      resetKey={path ?? ''}
      // The tag menu goes first, wherever the focus is (it may fall to the page).
      onEscape={() => (nav.menu ? nav.popMenu() : void nav.close())}
    >
      <Suspense>
        {m &&
          (m[1] === 'person' ? (
            <PersonWindow key={path} id={Number(m[2])} />
          ) : (
            <TitleWindow
              key={path}
              media={m[1] === 'tv' ? 'tv' : 'movie'}
              id={Number(m[2])}
            />
          ))}
      </Suspense>
    </Window>
  );
}
