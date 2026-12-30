import { Link, useNavigate } from '@tanstack/react-router';
import { Check, ChevronDown } from 'lucide-react';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import type { STAY } from '../../app/pages';
import { isKindFilter, KIND_FILTERS } from '../../shared/domain/labels';
import type { KindSearch } from '../../shared/domain/place';
import type { KindFilter } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { showInRow } from '../../shared/lib/showInRow';
import { CHOICE, stops, walk } from '../../shared/lib/walk';
import { menuClass } from '../../shared/ui/buttonClass';
import { Tabs } from '../../shared/ui/Tabs';
import { Dropdown, MENU_ITEM } from './Dropdown';

/**
 * Ряд типов: на телефоне листается вбок до края экрана. Поля по бокам — для рамки фокуса:
 * ряд с прокруткой её срезает.
 */
export const KIND_ROW =
  '-mx-4 overflow-x-auto px-4 [scrollbar-width:none] lg:-mx-3 lg:px-3';

/**
 * Типы вкладками, одни у списков, топа, поиска и человека; под ними стоит `TabPanel`, а вокруг —
 * ряд, который листается (`KIND_ROW`).
 */
export function KindTabs(props: {
  /**
   * Начало `id` вкладок и панели, у каждой страницы своё (`useId`): под открытой лежат
   * спрятанные (`Kept`).
   */
  ids: string;
  now: KindFilter;
  /** Счётчики; без них — одни названия. */
  counts?: Record<KindFilter, number>;
  /** Счётчик выбранного — серый, как у остальных. */
  quiet?: boolean;
  /** Какие типы показать; без них — все. */
  kinds?: readonly KindFilter[];
  /** Параметры этой же страницы с другим типом: готовые или из нынешних. */
  search(kind: KindFilter): KindSearch | ((now: object) => KindSearch);
  /** Как переходить: страница человека остаётся на месте (`STAY`). */
  nav?: typeof STAY;
}) {
  const { ids, now } = props;
  const navigate = useNavigate();
  // Новая страница и перезагрузка начинают ряд сначала: выбранный тип мог остаться за краем.
  useLayoutEffect(() => {
    const tab = document.getElementById(`${ids}-tab-${now}`);
    if (tab) showInRow([tab]);
  }, [ids, now]);
  return (
    <Tabs
      idPrefix={ids}
      label="Тип"
      tabs={KIND_FILTERS.filter(
        ([key]) => props.kinds?.includes(key) ?? true,
      ).map(([key, name]) => ({
        key,
        name,
        count: props.counts?.[key],
      }))}
      value={now}
      quiet={props.quiet}
      onChange={(key) => {
        if (!isKindFilter(key)) return;
        void navigate({
          to: '.',
          search: props.search(key),
          replace: true,
          ...props.nav,
        });
      }}
    />
  );
}

/** Те же типы меню справа от названия: поиск на телефоне, где ряд вкладок отнимал бы 60 px. */
export function KindMenu(
  props: Pick<Parameters<typeof KindTabs>[0], 'now' | 'search'>,
) {
  const { now } = props;
  return (
    <Dropdown
      name="Тип"
      label={
        <>
          {KIND_FILTERS.find(([key]) => key === now)?.[1]}
          <ChevronDown
            size={16}
            strokeWidth={2.2}
            aria-hidden="true"
            className="flex-none text-mauve-400"
          />
        </>
      }
      className={menuClass}
    >
      {KIND_FILTERS.map(([key, name]) => (
        <Link
          key={key}
          to="."
          search={props.search(key)}
          replace
          activeOptions={{ exact: true }}
          // Роутер сверяет адрес целиком, а в нём бывает ещё «Все N» (`all`).
          aria-current={key === now ? 'page' : undefined}
          className={cx(MENU_ITEM, 'text-mauve-200 current:text-accent')}
        >
          <span className="flex-1">{name}</span>
          {key === now && (
            <Check size={16} strokeWidth={2.2} aria-hidden="true" />
          )}
        </Link>
      ))}
    </Dropdown>
  );
}

/**
 * Типы отдельным рядом под названием: у поиска и «Ждётся» нет ни порядка, ни фильтров. → с последнего
 * типа никуда не ведёт: иначе пульт уходил бы в карточку под ним.
 *
 * Метка (`id`) — для роутера, у каждой страницы своя и та же после перезагрузки (не `useId`):
 * прокрутку элемента он переносит на следующую страницу по метке или по месту в разметке, и чужой
 * ряд вставал бы туда, где стоял этот.
 */
export function KindRow(props: {
  id: string;
  className?: string;
  children: ReactNode;
}) {
  const row = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={row}
      data-scroll-restoration-id={props.id}
      onKeyDown={(e) => walk(e, [stops(row.current, CHOICE)])}
      className={cx(KIND_ROW, 'mb-5', props.className)}
    >
      {props.children}
    </div>
  );
}
