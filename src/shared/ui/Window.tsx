import { useEffect, useRef, type ReactNode } from 'react';
import { sheetStack } from './layers';

/**
 * The window of a film, a series or a person: a panel beside the left column on a
 * computer, the whole screen on a phone. Not a modal <dialog>: the left column keeps
 * working. On opening and on each new address the window scrolls up and the focus goes
 * to the title; on closing it returns where it was. Esc calls onEscape unless a sheet
 * is open over the window.
 */
export function Window(props: {
  labelledBy: string;
  resetKey: string;
  onEscape(): void;
  children: ReactNode;
}) {
  const { labelledBy, resetKey, onEscape } = props;
  const panelRef = useRef<HTMLElement>(null);
  const openerRef = useRef<Element | null>(null);

  useEffect(() => {
    // Taken once: mounted twice (StrictMode in development), the window would find the
    // focus already on its own title.
    openerRef.current ??= document.activeElement;
    const opener = openerRef.current;
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus({ preventScroll: true });
      }
    };
  }, []);

  useEffect(() => {
    if (panelRef.current) panelRef.current.scrollTop = 0;
    document.getElementById(labelledBy)?.focus({ preventScroll: true });
  }, [resetKey, labelledBy]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (sheetStack.get().length) return;
      onEscape();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onEscape]);

  return (
    <section
      ref={panelRef}
      role="dialog"
      aria-labelledby={labelledBy}
      className="window"
      data-window
    >
      {props.children}
    </section>
  );
}
