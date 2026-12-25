import type { ReactNode } from 'react';
import { useOverlay } from '../../app/overlay';
import { Button } from './Button';

/** Свои кнопки листа, за ними «Закрыть»: шаг назад, к тому, что под листом. */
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
