import { useRouter } from '@tanstack/react-router';
import { Search, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useCatalogPage } from '../../app/pages';
import { readFind } from '../../shared/domain/place';
import { cx } from '../../shared/lib/cx';
import { useSearchFor } from './useSearchFor';

/**
 * Первая карточка выдачи на экране. Выдача под спрятанными страницами и оставшаяся от прежнего
 * запроса не в счёт.
 */
const firstFound = () =>
  [...document.querySelectorAll<HTMLElement>('main section a')].find(
    (a) => !a.closest('.kept-under, [aria-busy=true]'),
  );

/**
 * Поле поиска: щелчок или первая буква открывают страницу поиска, один фокус — нет. В поле
 * всегда запрос адреса, вне поиска оно пустое. Enter ведёт к первой карточке
 * найденного: табом и пультом до неё — через всю колонку.
 */
export function SearchBox() {
  const page = useCatalogPage();
  const at = page?.at;
  const q = page?.at === 'search' ? (page.search.q ?? '') : '';
  const open = useSearchFor();
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  // Пока печатают, адрес на экране отстаёт от поля на букву: сверяемся с последним, он с
  // полем вровень. Разошлись они, только когда запрос пришёл со стороны: по «Назад».
  useEffect(() => {
    const field = inputRef.current;
    const last = readFind(router.latestLocation.search).q ?? '';
    if (field && field.value !== last) field.value = last;
  }, [q, router]);
  // Как у ссылок: страница начинает грузиться от наведения, касания или фокуса.
  const prepare = () => void router.preloadRoute({ to: '/search' });
  return (
    // На компьютере это первая строка колонки, всегда на плашке; у поиска она нажата. У топа —
    // нет: в колонке у него своя строка.
    <search
      className={cx(
        'relative min-w-0 flex-1 lg:mb-1.5 lg:flex-none lg:rounded-lg',
        at === 'search'
          ? 'lg:bg-mauve-800'
          : 'lg:bg-mauve-800/60 lg:hover:bg-mauve-800',
      )}
    >
      <Search
        aria-hidden="true"
        size={18}
        strokeWidth={2.2}
        className="pointer-events-none absolute top-1/2 left-3 max-lg:left-2.5 -translate-y-1/2 text-mauve-400 lg:text-mauve-200 tv:size-5"
      />
      <input
        ref={inputRef}
        type="search"
        aria-label="Поиск"
        placeholder="Поиск"
        autoComplete="off"
        enterKeyHint="search"
        defaultValue={q}
        onPointerEnter={prepare}
        onFocus={prepare}
        onClick={(e) => open(e.currentTarget.value)}
        onChange={(e) => open(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || !q.trim()) return;
          const first = firstFound();
          if (!first) {
            // Ответ ещё в пути или пусто: на телефоне Enter хотя бы убирает клавиатуру с выдачи.
            if (matchMedia('(pointer: coarse)').matches) e.currentTarget.blur();
            return;
          }
          // Иначе это же нажатие открыло бы карточку.
          e.preventDefault();
          first.focus();
        }}
        className="peer h-10 w-full rounded-xl border border-mauve-800 bg-mauve-900 pr-10 text-base max-lg:h-11 max-lg:pl-8 max-lg:placeholder-shown:pr-0 placeholder:text-mauve-400 lg:rounded-lg lg:border-0 lg:bg-transparent lg:pl-[42px] lg:text-[15px] lg:font-medium lg:placeholder:text-mauve-200 tv:h-11 tv:pl-11 tv:text-lg [&::-webkit-search-cancel-button]:appearance-none"
      />
      {/* Видна, пока в поле есть текст: это знает браузер, поле неуправляемое. */}
      <button
        type="button"
        aria-label="Очистить"
        className="absolute top-0 right-0 grid size-10 max-lg:size-11 place-items-center rounded-xl text-mauve-400 lg:before:absolute lg:before:-inset-0.5 peer-placeholder-shown:hidden hover:text-mauve-50 active:scale-[0.94] motion-safe:transition-transform tv:size-11"
        onClick={() => {
          const field = inputRef.current!;
          field.value = '';
          field.focus();
          if (at === 'search') open('');
        }}
      >
        <X aria-hidden="true" size={18} strokeWidth={2.2} />
      </button>
    </search>
  );
}
