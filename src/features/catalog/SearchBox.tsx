import { Search, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useCatalogPlace } from '../../app/context';
import { cx } from '../../shared/lib/cx';
import { useSearchFor } from './useSearchFor';

/**
 * The search field; a click or the first letter opens the search page, focus alone does not.
 * The field keeps its own text: on a list it waits there for a return to the search.
 */
export function SearchBox() {
  const { searching, q, top } = useCatalogPlace();
  const open = useSearchFor();
  const inputRef = useRef<HTMLInputElement>(null);
  // A query that comes from elsewhere («Назад», a recent query) shows in the field; while
  // one types there, the field is ahead of the address and stays as it is.
  useEffect(() => {
    const field = inputRef.current;
    if (field && searching && document.activeElement !== field) field.value = q;
  }, [searching, q]);
  return (
    // On a computer it is the first row of the lists, always on a fill; pressed while searching
    // and in a top, which the search page leads to.
    <div
      className={cx(
        'relative min-w-0 flex-1 lg:mb-1.5 lg:flex-none lg:rounded-lg',
        searching || top
          ? 'lg:bg-mauve-800'
          : 'lg:bg-mauve-900 lg:hover:bg-mauve-800/75',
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
        className="peer h-10 w-full rounded-xl border border-mauve-800 bg-mauve-900 pr-10 pl-10 text-base max-lg:placeholder-shown:pr-2 placeholder:text-mauve-400 focus-visible:outline-offset-[-2px] lg:rounded-lg lg:border-0 lg:bg-transparent lg:pl-[42px] lg:text-[15px] lg:font-semibold lg:placeholder:text-mauve-300 [&::-webkit-search-cancel-button]:appearance-none"
      />
      {/* Shown while the field has text: the browser knows, the field is its own. */}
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
