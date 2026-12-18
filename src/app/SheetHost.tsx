import { Outlet, useChildMatches } from '@tanstack/react-router';
import { Suspense } from 'react';
import { Sheet } from '../shared/ui/Sheet';
import { useOverlay } from './overlay';

/** The tags and the settings: a modal sheet; Esc and a click beside it go one step back. */
export function SheetHost() {
  const nav = useOverlay();
  const shown = useChildMatches({ select: (m) => m[0]?.id ?? '' });
  return (
    <Sheet open onClose={nav.back} resetKey={shown} labelledBy="sheet-title">
      <Suspense fallback={<p className="text-sm text-mauve-400">Загружаю…</p>}>
        <Outlet />
      </Suspense>
    </Sheet>
  );
}
