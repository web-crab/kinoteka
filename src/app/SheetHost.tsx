import { Outlet, useChildMatches } from '@tanstack/react-router';
import { Sheet } from '../shared/ui/Sheet';
import { useOverlay } from './overlay';

/** Настройки: лист; Esc и щелчок мимо — один шаг назад. */
export function SheetHost() {
  const nav = useOverlay();
  const shown = useChildMatches({ select: (m) => m[0]?.id ?? '' });
  return (
    <Sheet open onClose={nav.back} resetKey={shown} labelledBy="sheet-title">
      <Outlet />
    </Sheet>
  );
}
