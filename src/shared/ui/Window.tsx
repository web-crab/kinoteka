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
 * Окно фильма, сериала или человека: на компьютере панель рядом с левой колонкой, на
 * телефоне весь экран. Не модальный <dialog>: левая колонка продолжает работать. При
 * открытии и на каждом новом адресе, до отрисовки, окно встаёт на `startAt` (начало или
 * место, где его оставил этот шаг истории), а фокус — на название; при закрытии фокус
 * возвращается, где был, если его не забрала левая колонка. Esc зовёт onEscape, если над
 * окном нет листа.
 */
export function Window(props: {
  labelledBy: string;
  resetKey: string;
  /** `data-scroll-restoration-id` панели: её прокрутку помнит роутер. */
  scrollId?: string;
  startAt?: number;
  onEscape(): void;
  children: ReactNode;
}) {
  const { labelledBy, resetKey, onEscape } = props;
  const panelRef = useRef<HTMLElement>(null);
  // Что было в фокусе, когда окно открылось: читается при первой отрисовке, пока окно фокус
  // не забрало, и остаётся, когда React монтирует его дважды (StrictMode).
  const [opener] = useState(() => document.activeElement);

  useEffect(
    () => () => {
      // Окно закрыл щелчок в колонке (поле поиска, список): фокус уже там.
      const active = document.activeElement;
      if (active && active !== document.body) return;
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
