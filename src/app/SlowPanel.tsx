import { useLocation } from '@tanstack/react-router';
import { RotateCcw } from 'lucide-react';
import { cx } from '../shared/lib/cx';
import { useStore } from '../shared/store/store';
import { SEGMENTS, segmentClass } from '../shared/ui/buttonClass';
import { useServices } from './context';
import { pace, pageOf, replay, type Pace } from './slowPages';

const PACES: readonly { key: Pace; name: string }[] = [
  { key: 'now', name: 'Сразу' },
  { key: 'second', name: '1 с' },
  { key: 'three', name: '3 с' },
  { key: 'stuck', name: 'Стоит' },
  { key: 'error', name: 'Ошибка' },
];

/**
 * Только dev-сервер: как быстро приходит страница фильма или человека. Нажатие загружает
 * открытую страницу заново, следующие открываются так же. Внизу, а не в колонке: на телефоне
 * у этих страниц колонки нет.
 */
export function SlowPanel() {
  const { queryClient } = useServices();
  const page = useLocation({ select: (l) => pageOf(l.pathname) });
  const now = useStore(pace);
  if (!page) return null;
  return (
    <div
      role="group"
      aria-label="Загрузка страницы"
      className={cx(
        SEGMENTS,
        'fixed right-4 bottom-4 z-30 flex shadow-xl ring-1 shadow-black/50 ring-mauve-700',
      )}
    >
      {PACES.map(({ key, name }) => (
        <button
          key={key}
          type="button"
          aria-pressed={key === now}
          className={segmentClass(
            key === now,
            key === now ? 'bg-mauve-100 text-mauve-950' : undefined,
          )}
          onClick={() => {
            pace.set(key);
            replay(queryClient, page);
          }}
        >
          {name}
        </button>
      ))}
      <button
        type="button"
        aria-label="Загрузить ещё раз"
        className={segmentClass(false)}
        onClick={() => replay(queryClient, page)}
      >
        <RotateCcw aria-hidden="true" size={16} strokeWidth={2.2} />
      </button>
    </div>
  );
}
