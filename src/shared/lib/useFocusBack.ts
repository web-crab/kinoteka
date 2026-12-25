import { useEffect, useRef, type RefObject } from 'react';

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
    const active = document.activeElement;
    if (was.current && !open && (!active || active === document.body)) {
      button.current?.focus();
    }
    was.current = open;
  }, [open, button]);
}
