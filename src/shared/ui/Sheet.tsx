import type { ReactNode } from 'react';
import { ToastViewport } from './ToastViewport';
import { useModal } from './useModal';

/**
 * Модальный <dialog>: фокус, Esc и подложка — от браузера. Esc и щелчок мимо панели зовут
 * onClose; что значит закрыть, решает тот, кто открыл.
 */
export function Sheet(props: {
  onClose(): void;
  labelledBy?: string;
  children: ReactNode;
}) {
  const { onClose } = props;
  const [dialogRef, id] = useModal();
  return (
    <dialog
      ref={dialogRef}
      className="sheet"
      aria-labelledby={props.labelledBy}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sheet-panel" data-sheet-panel>
        {props.children}
      </div>
      <ToastViewport sheetId={id} />
    </dialog>
  );
}
