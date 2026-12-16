import { X } from 'lucide-react';
import { useRef } from 'react';

export function SearchBox(props: { q: string; onQ(q: string): void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="relative my-2.5">
      <input
        ref={inputRef}
        type="search"
        aria-label="Поиск"
        placeholder="Найти фильм, сериал или мультфильм"
        autoComplete="off"
        enterKeyHint="search"
        value={props.q}
        onChange={(e) => props.onQ(e.target.value)}
        className="h-12 w-full rounded-[14px] border border-indigo-900 bg-indigo-950 pr-11 pl-4 text-base [&::-webkit-search-cancel-button]:appearance-none"
      />
      {props.q && (
        <button
          type="button"
          aria-label="Очистить"
          className="absolute top-0.5 right-0.5 grid size-11 place-items-center rounded-xl hover:bg-indigo-900 active:scale-[0.94] motion-safe:transition-transform"
          onClick={() => {
            props.onQ('');
            inputRef.current?.focus();
          }}
        >
          <X aria-hidden="true" size={20} />
        </button>
      )}
    </div>
  );
}
