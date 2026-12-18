import { Search, X } from 'lucide-react';
import { useRef } from 'react';
import { cx } from '../../shared/lib/cx';

/** The search field; a click or the first letter opens the search page, focus alone does not. */
export function SearchBox(props: {
  q: string;
  /** The search page is the place: the row looks pressed, like the current list. */
  searching: boolean;
  /** A new query; `enter` (typing) opens the search. */
  onQ(q: string, enter?: boolean): void;
  onEnter(): void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    // On a computer it is the first row of the lists, always on a fill; pressed while searching.
    <div
      className={cx(
        'relative min-w-0 flex-1 lg:mb-1.5 lg:flex-none lg:rounded-lg',
        props.searching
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
        value={props.q}
        onClick={props.onEnter}
        onChange={(e) => props.onQ(e.target.value, true)}
        className="h-10 w-full rounded-xl border border-mauve-800 bg-mauve-900 pr-10 pl-10 text-base placeholder:text-mauve-400 focus-visible:outline-offset-[-2px] lg:rounded-lg lg:border-0 lg:bg-transparent lg:pl-[42px] lg:text-[15px] lg:font-semibold lg:placeholder:text-mauve-300 [&::-webkit-search-cancel-button]:appearance-none"
      />
      {props.q && (
        <button
          type="button"
          aria-label="Очистить"
          className="absolute top-0 right-0 grid size-10 place-items-center rounded-xl text-mauve-400 hover:text-mauve-100 active:scale-[0.94] motion-safe:transition-transform"
          onClick={() => {
            props.onQ('');
            inputRef.current?.focus();
          }}
        >
          <X aria-hidden="true" size={18} />
        </button>
      )}
    </div>
  );
}
