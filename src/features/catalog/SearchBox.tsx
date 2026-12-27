import { useRouter } from '@tanstack/react-router';
import { Search, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useCatalogPlace } from '../../app/context';
import { cx } from '../../shared/lib/cx';
import { useSearchFor } from './useSearchFor';

/**
 * Поле поиска: щелчок или первая буква открывают страницу поиска, один фокус — нет. Текст
 * поле держит само: под списком он ждёт возвращения к поиску.
 */
export function SearchBox() {
  const { searching, q, top } = useCatalogPlace();
  const open = useSearchFor();
  const inputRef = useRef<HTMLInputElement>(null);
  const { history } = useRouter();
  // Последний переход — по истории, а не набор.
  const travelled = useRef(false);
  useEffect(
    () =>
      history.subscribe(({ action }) => {
        travelled.current = action.type !== 'PUSH' && action.type !== 'REPLACE';
      }),
    [history],
  );
  // Запрос, пришедший со стороны («Назад», недавний запрос), встаёт в поле; пока в нём
  // печатают, поле впереди адреса и остаётся как есть. «Назад» фокус из поля не уводит.
  useEffect(() => {
    const field = inputRef.current;
    if (!field || !searching) return;
    if (travelled.current || document.activeElement !== field) field.value = q;
  }, [searching, q]);
  return (
    // На компьютере это первая строка колонки, всегда на плашке; у поиска и у топа, куда
    // ведёт страница поиска, она нажата.
    <div
      className={cx(
        'relative min-w-0 flex-1 lg:mb-1.5 lg:flex-none lg:rounded-lg',
        searching || top
          ? 'lg:bg-mauve-800'
          : 'lg:bg-mauve-800/60 lg:hover:bg-mauve-800',
      )}
    >
      <Search
        aria-hidden="true"
        size={18}
        strokeWidth={2.2}
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-mauve-400 lg:text-mauve-300"
      />
      <input
        ref={inputRef}
        type="search"
        aria-label="Поиск"
        placeholder="Поиск"
        autoComplete="off"
        enterKeyHint="search"
        defaultValue={q}
        onClick={(e) => open(e.currentTarget.value)}
        onChange={(e) => open(e.currentTarget.value)}
        className="peer h-10 w-full rounded-xl border border-mauve-800 bg-mauve-900 pr-10 pl-10 text-base max-lg:placeholder-shown:pr-2 placeholder:text-mauve-400 lg:rounded-lg lg:border-0 lg:bg-transparent lg:pl-[42px] lg:text-[15px] lg:font-medium lg:placeholder:text-mauve-300 [&::-webkit-search-cancel-button]:appearance-none"
      />
      {/* Видна, пока в поле есть текст: это знает браузер, поле неуправляемое. */}
      <button
        type="button"
        aria-label="Очистить"
        className="absolute top-0 right-0 grid size-10 place-items-center rounded-xl text-mauve-400 peer-placeholder-shown:hidden hover:text-mauve-100 active:scale-[0.94] motion-safe:transition-transform"
        onClick={() => {
          const field = inputRef.current!;
          field.value = '';
          field.focus();
          if (searching) open('');
        }}
      >
        <X aria-hidden="true" size={18} />
      </button>
    </div>
  );
}
