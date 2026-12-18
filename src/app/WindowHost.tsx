import { useState } from 'react';
import { useLocation } from 'wouter';
import { PersonPage } from '../features/person/PersonPage';
import { TitlePage } from '../features/title/TitlePage';
import { Window } from '../shared/ui/Window';
import { isSheetPath, isWindowPath, useSheetNav } from './nav';

const ROUTE = /^\/(movie|tv|person)\/(\d+)/;

/**
 * The film, series or person of the address in the window. A sheet opened over it (the
 * tags) keeps the window beneath: the last window address is remembered until the catalog.
 */
export function WindowHost() {
  const [location] = useLocation();
  const nav = useSheetNav();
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
      {m &&
        (m[1] === 'person' ? (
          <PersonPage key={path} id={Number(m[2])} />
        ) : (
          <TitlePage
            key={path}
            media={m[1] === 'tv' ? 'tv' : 'movie'}
            id={Number(m[2])}
          />
        ))}
    </Window>
  );
}
