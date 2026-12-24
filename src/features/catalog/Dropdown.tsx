import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { cx } from '../../shared/lib/cx';

/**
 * Кнопка с меню под ней: ссылки или кнопки. На компьютере — панель под краем кнопки, на
 * телефоне — панель у нижнего края экрана, поверх полосы списков. Не шаг истории: закрывают
 * сделанный выбор, Esc, щелчок мимо и ушедший фокус. Закрывшись, меню оставляет фокус на
 * кнопке. ↓ и ↑ пульта ходят по кнопке и пунктам.
 */
export function Dropdown(props: {
  /** О чём меню, для чтения с экрана и для панели телефона: «Порядок». */
  name: string;
  /** Текст кнопки. */
  label: ReactNode;
  /** Вид кнопки: она горит, пока меню открыто. */
  className: (open: boolean) => string;
  /** Пункты: ссылки или кнопки. */
  children: ReactNode;
  /** Каким краем панель стоит под кнопкой на компьютере; обычно правым. */
  align?: 'left' | 'right';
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
    // Esc закрывает только меню, где бы ни был фокус.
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

  // Сделанный выбор закрывает меню под фокусом, и фокус пропадает вместе с пунктом: пульт
  // начал бы с верха страницы. Возвращаем его кнопке.
  const wasOpen = useRef(false);
  useEffect(() => {
    const active = document.activeElement;
    if (wasOpen.current && !open && (!active || active === document.body)) {
      buttonRef.current?.focus();
    }
    wasOpen.current = open;
  }, [open]);

  // Стрелки пульта в открытом меню. Браузер берёт ближайшее в сторону стрелки, а карточка под
  // меню ближе следующего пункта: ↓ с первого уводила из меню и закрывала его. Здесь ↓ и ↑
  // ходят по кнопке и пунктам, ← и → с пункта никуда не ведут.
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
      className="relative flex-none"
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
          onClick={(e) => {
            if (e.target instanceof Element && e.target.closest('a, button')) {
              setOpen(false);
            }
          }}
          className={cx(
            'fixed inset-x-0 bottom-0 z-30 flex max-h-[70vh] flex-col gap-0.5 overflow-y-auto rounded-t-[14px] bg-mauve-900 p-1.5 pb-[max(6px,env(safe-area-inset-bottom))] shadow-[0_16px_40px_rgb(0_0_0/0.6)] lg:absolute lg:inset-x-auto lg:top-full lg:bottom-auto lg:mt-1.5 lg:max-h-[420px] lg:min-w-[220px] lg:rounded-[14px] lg:pb-1.5',
            props.align === 'left' ? 'lg:left-0' : 'lg:right-0',
          )}
        >
          <p className="m-0 px-3 pt-1 pb-1.5 text-xs font-semibold tracking-wide text-mauve-400 uppercase lg:hidden">
            {props.name}
          </p>
          {props.children}
        </div>
      )}
    </div>
  );
}
