import { Link } from '@tanstack/react-router';
import { Hash } from 'lucide-react';
import { readKind } from '../../shared/domain/place';

/**
 * Вход в топы на телефоне, со страницы поиска: топ выбранного типа, в самом топе его меняют
 * вкладки. На компьютере «Топ-250» стоит в левой колонке.
 */
export function TopTiles() {
  return (
    <nav aria-label="Топы IMDb" className="mb-5 grid lg:hidden">
      <Link
        to="/top"
        search={readKind}
        className="flex h-14 min-w-0 items-center gap-3 rounded-xl bg-mauve-900 px-3 text-left hover:bg-mauve-800 active:scale-[0.99] motion-safe:transition-transform sm:max-w-[300px] tv:h-16 tv:max-w-[360px]"
      >
        <Hash
          aria-hidden="true"
          size={20}
          strokeWidth={2.2}
          className="flex-none text-accent"
        />
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-[15px] leading-tight font-semibold text-mauve-50 tv:text-lg">
            Топ-250
          </span>{' '}
          <span className="truncate text-[13px] leading-tight text-mauve-400 tv:text-base">
            IMDb
          </span>
        </span>
      </Link>
    </nav>
  );
}
