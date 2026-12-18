import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { sheetStack } from './layers';

/**
 * The window of a film, a series or a person: a panel beside the left column on a
 * computer, the whole screen on a phone. Not a modal <dialog>: the left column keeps
 * working. On opening and on each new address, before it is painted, the window scrolls to
 * `startAt` (the top, or where this step of history left it) and the focus goes to the
 * title; on closing the focus returns where it was. Esc calls onEscape unless a sheet is
 * open over the window.
 */
export function Window(props: {
  labelledBy: string;
  resetKey: string;
  /** The panel's `data-scroll-restoration-id`: the router remembers its scroll. */
  scrollId?: string;
  startAt?: number;
  onEscape(): void;
  children: ReactNode;
}) {
  const { labelledBy, resetKey, onEscape } = props;
  const panelRef = useRef<HTMLElement>(null);
  // What had the focus as the window opened: read on the first render, before the window
  // takes the focus, and kept when React mounts it twice (StrictMode in development).
  const [opener] = useState(() => document.activeElement);

  useEffect(
    () => () => {
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus({ preventScroll: true });
      }
    },
    [opener],
  );

  const show = useEffectEvent(() => {
    if (panelRef.current) panelRef.current.scrollTop = props.startAt ?? 0;
    document.getElementById(labelledBy)?.focus({ preventScroll: true });
  });
  useLayoutEffect(() => show(), [resetKey]);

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
      data-scroll-restoration-id={props.scrollId}
    >
      {props.children}
    </section>
  );
}
