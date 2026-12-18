import type { ReactNode } from 'react';
import { useOverlay } from '../../app/overlay';
import { Button } from './Button';

/** «← Назад» when there is a sheet to go back to, then extra buttons and «Закрыть». */
export function NavRow(props: { extra?: ReactNode }) {
  const nav = useOverlay();
  return (
    <div className="mt-5 flex flex-wrap items-center gap-2">
      {nav.depth > 1 && (
        <Button variant="ghost" onClick={nav.back}>
          ← Назад
        </Button>
      )}
      <span className="flex-1" />
      {props.extra}
      <Button variant="ghost" onClick={nav.close}>
        Закрыть
      </Button>
    </div>
  );
}
