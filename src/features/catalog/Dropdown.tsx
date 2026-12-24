import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { cx } from '../../shared/lib/cx';

/**
 * A button with a menu of choices under it. A computer: a panel under the button; a phone:
 * a panel at the bottom of the screen, over the lists' bar. No step of history: Esc, a
 * click elsewhere or the focus leaving close it. `children` gets `close`: a menu with one
 * choice closes on it, one with several stays open. Closed, it leaves the focus on its
 * button. A remote's ↓ and ↑ walk the button and the choices.
 */
export function Dropdown(props: {
  /** What the menu chooses, for a screen reader and the phone's panel: «Порядок». */
  name: string;
  /** The button's text. */
  label: ReactNode;
  /** The panel under the button's right edge, for a button at the right of the page. */
  right?: boolean;
  /** The plate the button stands on. */
  frame?: string;
  /** The button's look, lit while its menu is open. */
  className: (open: boolean) => string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (e.target instanceof Node && !rootRef.current?.contains(e.target)) {
        setOpen(false);
      }
    };
    // Esc closes the menu alone, wherever the focus is.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  // A choice made closes the menu under the focus, and the focus is gone with its link: a
  // remote would start again from the top of the page. Back to the button.
  const wasOpen = useRef(false);
  useEffect(() => {
    const active = document.activeElement;
    if (wasOpen.current && !open && (!active || active === document.body)) {
      buttonRef.current?.focus();
    }
    wasOpen.current = open;
  }, [open]);

  // The remote's arrows in the open menu. The browser's spatial navigation takes the nearest
  // thing in the arrow's direction, and a card under the menu is nearer than the menu's next
  // choice: ↓ from the first one left the menu, and closed it. Here ↓ and ↑ walk the button
  // and the choices; ← and → on a choice go nowhere.
  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (!open || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const stops = [
      buttonRef.current,
      ...(menuRef.current?.querySelectorAll<HTMLElement>('a, button') ?? []),
    ];
    const at = stops.findIndex((el) => el === document.activeElement);
    if (at < 0) return;
    let to: HTMLElement | null | undefined;
    if (e.key === 'ArrowDown') to = stops[at + 1] ?? stops[at];
    else if (e.key === 'ArrowUp') to = stops[at - 1];
    else if (at > 0 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      to = stops[at];
    }
    if (!to) return;
    e.preventDefault();
    to.focus();
  };

  return (
    <div
      ref={rootRef}
      className={cx('relative flex-none', props.frame)}
      onKeyDown={onKeyDown}
      onBlur={(e) => {
        const to = e.relatedTarget;
        if (to instanceof Node && !e.currentTarget.contains(to)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={props.className(open)}
      >
        {props.label}
      </button>
      {open && (
        <div
          ref={menuRef}
          role="group"
          aria-label={props.name}
          className={cx(
            'fixed inset-x-0 bottom-0 z-30 flex max-h-[70vh] flex-col gap-0.5 overflow-y-auto rounded-t-[14px] bg-mauve-900 p-1.5 pb-[max(6px,env(safe-area-inset-bottom))] shadow-[0_16px_40px_rgb(0_0_0/0.6)] lg:absolute lg:inset-x-auto lg:top-full lg:bottom-auto lg:mt-1.5 lg:max-h-[420px] lg:min-w-[220px] lg:rounded-[14px] lg:pb-1.5',
            props.right ? 'lg:right-0' : 'lg:left-0',
          )}
        >
          <p className="m-0 px-3 pt-1 pb-1.5 text-xs font-semibold tracking-wide text-mauve-400 uppercase lg:hidden">
            {props.name}
          </p>
          {props.children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}
