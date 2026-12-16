import { useEffect, useId, useRef, type ReactNode } from 'react';
import { sheetStack } from './layers';
import { ToastViewport } from './ToastViewport';

/**
 * A modal <dialog>: focus, Esc and the backdrop come from the browser.
 * Esc and a click outside the panel call onClose; the caller decides what closing means.
 */
export function Sheet(props: {
  open: boolean;
  onClose(): void;
  labelledBy?: string;
  resetKey?: string;
  children: ReactNode;
}) {
  const { open, onClose, resetKey } = props;
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    if (!dialog.open) dialog.showModal();
    sheetStack.set((stack) => [...stack, id]);
    return () => {
      sheetStack.set((stack) => stack.filter((x) => x !== id));
      if (dialog.open) dialog.close();
    };
  }, [open, id]);

  useEffect(() => {
    if (panelRef.current) panelRef.current.scrollTop = 0;
  }, [resetKey]);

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
      <div ref={panelRef} className="sheet-panel" data-sheet-panel>
        {props.children}
      </div>
      <ToastViewport sheetId={id} />
    </dialog>
  );
}
