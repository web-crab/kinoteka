import { Link, useMatch, useMatches } from '@tanstack/react-router';
import { MonitorPlay } from 'lucide-react';
import { useState } from 'react';
import { useServices } from '../../app/context';
import { UpdateCard } from '../../app/Notices';
import { DEV, START } from '../../app/dev';
import { Logo } from '../../app/Logo';
import { AddTag } from './AddTag';
import { Dice } from './Dice';
import { cx } from '../../shared/lib/cx';
import { SearchBox } from './SearchBox';
import { StatusTabs } from './StatusTabs';
import { TopLink } from './TopLink';
import { TagFilter } from './TagFilter';

/**
 * Навигация каталога: одни и те же части, CSS раскладывает их двумя способами.
 * Телефон: сверху логотип и поиск, под ними ряд тегов с «+» (на странице поиска его нет), статусы
 * и «Ждётся» — полосой внизу. Компьютер (lg): колонка слева — логотип, поиск, статусы, теги, сразу
 * за последним «Новый тег», а у самого низа карточка новой версии. Тегов больше, чем помещается, —
 * листаются строки, а «Новый тег» прилипает к низу и остаётся на виду. Колонку от страницы отделяет
 * тон, а не линия. Настроек здесь нет: они нужны один раз, и ведут в них места, где без них не
 * обойтись.
 */
export function Header() {
  const { backend } = useServices();
  // Фильм и человек на телефоне — во весь экран: кадр начинается с верхнего края.
  const full = useMatches({
    select: (matches) => matches.some((m) => m.staticData.fullScreen),
  });
  // На странице поиска поле телефона занимает и место логотипа: рядом с ним в поле видно
  // четыре буквы запроса. Ряда тегов там тоже нет: над клавиатурой важнее найденное.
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
        'sticky top-0 z-10 border-b border-mauve-800 px-4 before:absolute before:inset-0 before:-z-10 before:bg-mauve-950/95 before:backdrop-blur-md lg:flex lg:h-dvh lg:flex-col lg:scroll-pb-20 lg:overflow-y-auto lg:scrollbar-none lg:border-b-0 lg:bg-(--side) lg:[--side:color-mix(in_srgb,var(--color-mauve-900)_50%,var(--color-mauve-950))] lg:px-3 lg:pt-5 lg:pb-3 lg:before:hidden',
        full && 'max-lg:hidden',
      )}
    >
      <div className="flex h-16 items-center gap-2 lg:contents">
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
              className="relative -mx-2 -my-1 inline-flex rounded-lg px-2 py-1 text-mauve-50 hover:bg-mauve-800/60 max-lg:before:absolute max-lg:before:inset-x-0 max-lg:before:-inset-y-1.5 active:scale-[0.97] motion-safe:transition-transform"
            >
              <Logo />
            </Link>
            <Dice className="relative -my-2 grid size-10 flex-none place-items-center rounded-xl text-mauve-200 hover:bg-mauve-800/60 hover:text-accent active:scale-[0.94] motion-safe:transition-transform max-lg:w-9 max-lg:before:absolute max-lg:before:-inset-x-1 max-lg:before:-inset-y-0.5 lg:ml-auto tv:size-11" />
          </div>
          {/* Только dev-сервер: чьи данные и кнопка, которая зовёт заставку, не дожидаясь простоя. */}
          <div className="hidden gap-1 text-xs font-semibold whitespace-nowrap text-mauve-200 lg:flex empty:hidden">
            {backend.mode === 'fake' && (
              <span className="rounded-full bg-mauve-800 px-2 py-0.5">
                Тестовые данные
              </span>
            )}
            {DEV && (
              <button
                type="button"
                aria-label="Заставка"
                title="Заставка"
                className="rounded-full bg-mauve-800 px-2 hover:bg-mauve-700"
                onClick={() => window.dispatchEvent(new Event(START))}
              >
                <MonitorPlay aria-hidden="true" size={14} strokeWidth={2.2} />
              </button>
            )}
          </div>
        </div>
        <SearchBox />
      </div>
      <StatusTabs />
      <TopLink />
      {/* Справа у ряда поле под «+» с его затемнением: последний тег из-под них выезжает. */}
      <div className={cx('relative lg:contents', searching && 'max-lg:hidden')}>
        <div
          className={cx(
            'flex min-h-11 scroll-pr-16 items-start overflow-x-auto pr-16 pb-2.5 [scrollbar-width:none] lg:contents',
            adding && 'max-lg:hidden',
          )}
        >
          <TagFilter />
        </div>
        {/* Остаток колонки под тегами, на телефоне его нет: «Новый тег» сразу за последним, карточка
            новой версии у низа. Не помещаются — прилипают к низу. Перехода над ним нет: он гасил
            бы низ плашки открытого последнего тега. */}
        <div className="max-lg:contents lg:sticky lg:-bottom-3 lg:-mb-3 lg:flex lg:flex-auto lg:flex-col lg:gap-3 lg:bg-(--side) lg:pt-1 lg:pb-3">
          <AddTag adding={adding} onAdding={setAdding} />
          <UpdateCard />
        </div>
      </div>
    </header>
  );
}
