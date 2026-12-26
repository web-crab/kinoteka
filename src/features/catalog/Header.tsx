import { MonitorPlay, Settings } from 'lucide-react';
import { useState } from 'react';
import { useCatalogPlace, useServices } from '../../app/context';
import { UpdateCard } from '../../app/Notices';
import { DEV, START } from '../../app/dev';
import { Logo } from '../../app/Logo';
import { useRouter } from '@tanstack/react-router';
import { toCatalog, useOpen } from '../../app/overlay';
import { AddTag } from './AddTag';
import { Dice } from './Dice';
import { KindTabs } from './KindTabs';
import { pickHome } from '../../shared/domain/place';
import { cx } from '../../shared/lib/cx';
import { PlaceLink } from './PlaceLink';
import { SearchBox } from './SearchBox';
import { StatusTabs } from './StatusTabs';
import { TopLink } from './TopLink';
import { TagFilter } from './TagFilter';
import type { Place } from './usePlace';

/**
 * Навигация каталога: одни и те же части, CSS раскладывает их двумя способами.
 * Телефон: сверху логотип, поиск и шестерёнка, под ними ряд тегов с «+», статусы и
 * «Ждётся» — полосой внизу. Компьютер (lg): колонка слева — логотип, поиск, статусы, теги,
 * «Новый тег», шестерёнка внизу; под ней карточка новой версии, прижатая к низу, пока
 * остальное листается. Колонку от страницы отделяет тон, а не линия. У поиска и топа здесь же тип, перед тегами.
 */
export function Header(props: { place: Place; inert?: boolean }) {
  const { backend } = useServices();
  const place = useCatalogPlace();
  const { top, home } = place;
  const typed = Boolean(top) || props.place.searching;
  const router = useRouter();
  const open = useOpen();
  // Поле нового тега: на телефоне оно стоит на месте ряда.
  const [adding, setAdding] = useState(false);
  return (
    // Размытие — на ::before: с backdrop-filter на самой шапке закреплённая полоса внизу
    // встала бы внутрь неё.
    <header
      inert={props.inert}
      // Щелчок здесь при открытом окне сперва уходит в каталог (своим шагом: «Назад» вернёт
      // окно), а потом повторяется уже над списком.
      onClickCapture={(e) => {
        if (router.state.location.pathname === '/') return;
        const target = (e.target as Element).closest<HTMLElement>(
          'button, a, input, select, label',
        );
        if (!target) return;
        e.preventDefault();
        e.stopPropagation();
        void toCatalog(router).then(() => {
          target.focus({ preventScroll: true });
          target.click();
        });
      }}
      className="sticky top-0 z-10 border-b border-mauve-800 px-4 before:absolute before:inset-0 before:-z-10 before:bg-mauve-950/92 before:backdrop-blur-md lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto lg:scrollbar-none lg:border-b-0 lg:bg-mauve-900/50 lg:px-3 lg:py-5 lg:before:hidden"
    >
      <div className="flex h-16 items-center gap-2 max-lg:pr-12 lg:contents">
        <div className="flex flex-none flex-col items-start gap-2 lg:mb-5 lg:pl-3">
          <div className="flex items-center lg:w-full lg:gap-1">
            {/* Логотип ведёт на главную. */}
            <PlaceLink
              to={pickHome(place)}
              current={home}
              // Поля — под кольцо фокуса: оно внутри края и без них легло бы на буквы.
              className="-mx-2 -my-1 inline-flex rounded-md px-2 py-1 text-mauve-50 no-underline active:scale-[0.97] motion-safe:transition-transform"
            >
              <Logo />
            </PlaceLink>
            <Dice className="-my-2 max-lg:w-9 lg:ml-auto" />
          </div>
          {backend.mode === 'fake' && (
            <span className="hidden rounded-full bg-mauve-800 px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-mauve-300 lg:inline">
              Тестовые данные
            </span>
          )}
        </div>
        <SearchBox />
      </div>
      <StatusTabs />
      <TopLink />
      {/* У списка тип над сеткой; поиск и топ выбирают его здесь. Теги здесь везде.
          Справа у ряда поле под «+»: последний тег из-под него выезжает. */}
      <div className="relative lg:contents">
        <div
          className={cx(
            'flex min-h-11 scroll-pr-12 items-start gap-2 overflow-x-auto pr-12 pb-2.5 [scrollbar-width:none] lg:contents',
            adding && 'max-lg:hidden',
          )}
        >
          {typed && <KindTabs place={props.place} />}
          <TagFilter alone={!typed} />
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
            className="-ml-3 hidden h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium text-mauve-400 hover:bg-mauve-800 hover:text-mauve-100 active:scale-[0.97] motion-safe:transition-transform lg:inline-flex"
            onClick={() => window.dispatchEvent(new Event(START))}
          >
            <MonitorPlay aria-hidden="true" size={20} strokeWidth={2.2} />
            Скринсейвер
          </button>
        )}
        <button
          type="button"
          aria-label="Настройки"
          className="grid size-10 flex-none place-items-center rounded-xl text-mauve-300 hover:bg-mauve-800 hover:text-mauve-100 active:scale-[0.94] motion-safe:transition-transform lg:ml-auto"
          onClick={() => open({ to: '/settings' })}
        >
          <Settings aria-hidden="true" size={20} />
        </button>
      </div>
      <UpdateCard />
    </header>
  );
}
