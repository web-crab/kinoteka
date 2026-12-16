import { Search, X } from 'lucide-react';
import { useRef } from 'react';

export function SearchBox(props: { q: string; onQ(q: string): void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="relative min-w-0 flex-1 lg:flex-none">
      <Search
        aria-hidden="true"
        size={18}
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-mauve-400"
      />
      <input
        ref={inputRef}
        type="search"
        aria-label="Поиск"
        placeholder="Найти фильм"
        autoComplete="off"
        enterKeyHint="search"
        value={props.q}
        onChange={(e) => props.onQ(e.target.value)}
        className="h-10 w-full rounded-xl border border-mauve-800 bg-mauve-900 pr-10 pl-10 text-base [&::-webkit-search-cancel-button]:appearance-none"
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
