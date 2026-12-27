import { useLocation } from '@tanstack/react-router';
import { useEffect, useState } from 'react';

/** Шаги истории, на которых флаг стоит; до перезагрузки сайта. */
const steps = new Set<string>();

/**
 * Флаг, который помнит шаг истории: раскрытое на странице раскрыто и после «Назад», иначе
 * страница была бы короче и сохранённая прокрутка попала бы мимо.
 */
export function useStepFlag(name: string) {
  const key = useLocation({ select: (l) => l.state.__TSR_key });
  const id = `${name}:${key}`;
  const [on, setOn] = useState(() => steps.has(id));
  // И при смене шага под тем же экраном: каждая буква запроса заменяет шаг новым.
  useEffect(() => {
    if (on) steps.add(id);
    else steps.delete(id);
  }, [on, id]);
  return [on, setOn] as const;
}
