import { useEffect, useRef, type RefObject } from 'react';

/** Фокус пропал вместе с тем, что его держало; ушедший в другое место — не пропал. */
export const focusLost = (): boolean =>
  !document.activeElement || document.activeElement === document.body;

/**
 * Название открытой страницы: карточки, которой её открыли, на экране больше нет, и потерянный
 * фокус берёт оно — пульт начинает отсюда. Самому названию нужен `tabIndex={-1}`.
 */
export function useTitleFocus(): RefObject<HTMLHeadingElement | null> {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusLost()) title.current?.focus({ preventScroll: true });
  }, []);
  return title;
}

/**
 * Меню или поле закрылось под фокусом, и фокус пропал вместе с ним: пульт начал бы с верха
 * страницы. Возвращает фокус кнопке, которая его открывала. Фокус, ушедший в другое место,
 * не трогает.
 */
export function useFocusBack(
  open: boolean,
  button: RefObject<HTMLElement | null>,
) {
  const was = useRef(open);
  useEffect(() => {
    if (was.current && !open && focusLost()) {
      button.current?.focus();
    }
    was.current = open;
  }, [open, button]);
}
