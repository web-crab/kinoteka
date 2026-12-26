import { Outlet } from '@tanstack/react-router';
import { Sheet } from '../shared/ui/Sheet';
import { useOverlay } from './overlay';

/** Лист поверх каталога или окна (настройки): Esc и щелчок мимо — один шаг назад. */
export function SheetHost() {
  const nav = useOverlay();
  return (
    <Sheet open onClose={nav.back} labelledBy="sheet-title">
      <Outlet />
    </Sheet>
  );
}
