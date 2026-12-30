import { Link, useMatch, useMatches } from '@tanstack/react-router';
import { MonitorPlay, Settings } from 'lucide-react';
import { useState } from 'react';
import { useServices } from '../../app/context';
import { UpdateCard } from '../../app/Notices';
import { DEV, START } from '../../app/dev';
import { Logo } from '../../app/Logo';
import { AddTag } from './AddTag';
import { Dice } from './Dice';
import { cx } from '../../shared/lib/cx';
import { TAP } from '../../shared/ui/buttonClass';
import { SearchBox } from './SearchBox';
import { StatusTabs } from './StatusTabs';
import { TopLink } from './TopLink';
import { TagFilter } from './TagFilter';

/**
 * Навигация каталога: одни и те же части, CSS раскладывает их двумя способами.
 * Телефон: сверху логотип, поиск и шестерёнка, под ними ряд тегов с «+», статусы и
 * «Ждётся» — полосой внизу. Компьютер (lg): колонка слева — логотип, поиск, статусы, теги,
 * «Новый тег», шестерёнка внизу; под ней карточка новой версии, прижатая к низу, пока
 * остальное листается. Колонку от страницы отделяет тон, а не линия.
 */
export function Header() {
  const { backend } = useServices();
  // Фильм и человек на телефоне — во весь экран: кадр начинается с верхнего края.
  const full = useMatches({
    select: (matches) => matches.some((m) => m.staticData.fullScreen),
  });
  // На странице поиска поле телефона занимает и место логотипа: рядом с ним в поле видно
  // четыре буквы запроса.
  const searching = useMatch({
    from: '/search',
    shouldThrow: false,
    select: () => true,
  });
  // Поле нового тега: на телефоне оно стоит на месте ряда.
  const [adding, setAdding] = useState(false);
  return (
    // Размытие — на ::before: с backdrop-filter на самой шапке закреплённая полоса внизу
    // встала бы внутрь неё.
    <header
      className={cx(
        'sticky top-0 z-10 border-b border-mauve-800 px-4 before:absolute before:inset-0 before:-z-10 before:bg-mauve-950/95 before:backdrop-blur-md lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto lg:scrollbar-none lg:border-b-0 lg:bg-[color-mix(in_srgb,var(--color-mauve-900)_50%,var(--color-mauve-950))] lg:px-3 lg:py-5 lg:before:hidden',
        full && 'max-lg:hidden',
      )}
    >
      <div className="flex h-16 items-center gap-2 max-lg:pr-12 lg:contents">
        <div
          className={cx(
            'flex flex-none flex-col items-start gap-2 lg:mb-5 lg:pl-3',
            searching && 'max-sm:hidden',
          )}
        >
          <div className="flex items-center lg:w-full lg:gap-1">
            {/* Логотип ведёт на главную. */}
            <Link
              to="/"
              activeOptions={{ exact: true, includeSearch: false }}
              // Поля — под кольцо фокуса: оно внутри края и без них легло бы на буквы.
              className="-mx-2 -my-1 inline-flex rounded-lg px-2 py-1 text-mauve-50 no-underline active:scale-[0.97] motion-safe:transition-transform"
            >
              <Logo />
            </Link>
            <Dice className="-my-2 max-lg:w-9 lg:ml-auto" />
          </div>
          {backend.mode === 'fake' && (
            <span className="hidden rounded-full bg-mauve-800 px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-mauve-200 lg:inline">
              Тестовые данные
            </span>
          )}
        </div>
        <SearchBox />
      </div>
      <StatusTabs />
      <TopLink />
      {/* Справа у ряда поле под «+» с его затемнением: последний тег из-под них выезжает. */}
      <div className="relative lg:contents">
        <div
          className={cx(
            'flex min-h-11 scroll-pr-16 items-start overflow-x-auto pr-16 pb-2.5 [scrollbar-width:none] lg:contents',
            adding && 'max-lg:hidden',
          )}
        >
          <TagFilter />
        </div>
        <AddTag adding={adding} onAdding={setAdding} />
      </div>
      {/* Последними и в разметке: Tab идёт сверху вниз, как видно в колонке. На телефоне они
          наверху, справа от поиска, на месте, которое оставляет им его ряд. */}
      <div className="absolute top-3 right-4 flex flex-none items-center gap-2 lg:static lg:mt-auto lg:pt-5 lg:pl-3">
        {/* Только dev-сервер: зовёт заставку сразу, не дожидаясь простоя. */}
        {DEV && (
          <button
            type="button"
            className="-ml-3 hidden h-10 items-center gap-2 rounded-xl px-3 text-[15px] font-medium text-mauve-400 hover:bg-mauve-800/60 hover:text-mauve-50 active:scale-[0.97] motion-safe:transition-transform lg:inline-flex"
            onClick={() => window.dispatchEvent(new Event(START))}
          >
            <MonitorPlay aria-hidden="true" size={20} strokeWidth={2.2} />
            Скринсейвер
          </button>
        )}
        <Link
          to="/settings"
          aria-label="Настройки"
          className={cx(
            TAP,
            'grid size-10 flex-none place-items-center rounded-xl text-mauve-200 hover:bg-mauve-800/60 hover:text-mauve-50 active:scale-[0.94] motion-safe:transition-transform lg:ml-auto tv:size-11',
          )}
        >
          <Settings aria-hidden="true" size={20} />
        </Link>
      </div>
      <UpdateCard />
    </header>
  );
}
