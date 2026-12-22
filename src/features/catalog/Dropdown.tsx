import { ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cx } from '../../shared/lib/cx';

/**
 * A button with a menu of choices under it. A computer: a panel under the button; a phone:
 * a panel at the bottom of the screen, over the lists' bar. No step of history: Esc, a
 * click elsewhere or the focus leaving close it. `children` gets `close`: a menu with one
 * choice closes on it, one with several stays open.
 */
export function Dropdown(props: {
  /** What the menu chooses, for a screen reader and the phone's panel: «Жанр». */
  name: string;
  /** The button's text. */
  label: ReactNode;
  /** Something is chosen: the button is lit. */
  active?: boolean;
  /** The panel under the button's right edge, for a button at the right of the page. */
  right?: boolean;
  className: string;
  activeClassName?: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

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

  return (
    <div
      ref={rootRef}
      className="relative flex-none"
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
        className={cx(props.className, props.active && props.activeClassName)}
      >
        {props.label}
        <ChevronDown
          size={15}
          strokeWidth={2.2}
          aria-hidden="true"
          className={cx(
            '-mr-1 flex-none opacity-70 motion-safe:transition-transform',
            open && 'rotate-180',
          )}
        />
      </button>
      {open && (
        <div
          role="group"
          aria-label={props.name}
          className={cx(
            'fixed inset-x-0 bottom-0 z-30 flex max-h-[70vh] flex-col gap-0.5 overflow-y-auto rounded-t-xl border border-mauve-800 bg-mauve-950 p-2 pb-[max(8px,env(safe-area-inset-bottom))] shadow-lg shadow-black/50 lg:absolute lg:inset-x-auto lg:top-full lg:bottom-auto lg:mt-1.5 lg:max-h-[420px] lg:min-w-[220px] lg:rounded-xl lg:pb-2',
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
