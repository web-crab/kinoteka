import type { ReactNode } from 'react';
import { useOverlay } from '../../app/overlay';
import { Button } from './Button';

/** Extra buttons, then «Закрыть»: one step back, to what was under the sheet. */
export function NavRow(props: { extra?: ReactNode }) {
  const nav = useOverlay();
  return (
    <div className="mt-5 flex flex-wrap items-center gap-2">
      <span className="flex-1" />
      {props.extra}
      <Button variant="ghost" onClick={nav.back}>
        Закрыть
      </Button>
    </div>
  );
}
