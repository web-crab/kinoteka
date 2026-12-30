import { useEffect, useRef, type RefObject } from 'react';

/** Фокус пропал вместе с тем, что его держало; ушедший в другое место — не пропал. */
export const focusLost = (): boolean =>
  !document.activeElement || document.activeElement === document.body;

/**
 * С чего пульт начинает открытую страницу: карточки, которой её открыли, на экране больше нет, и
 * потерянный фокус берёт её название (ему нужен `tabIndex={-1}`), а у упавшей — кнопка. И снова,
 * когда меняется `stage`: с прежним могла исчезнуть кнопка под фокусом.
 */
export function usePageFocus<T extends HTMLElement>(
  stage?: string | boolean,
): RefObject<T | null> {
  const start = useRef<T>(null);
  useEffect(() => {
    if (focusLost()) start.current?.focus({ preventScroll: true });
  }, [stage]);
  return start;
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
