import { useNavigate } from '@tanstack/react-router';
import { useRef, type ReactNode } from 'react';
import { useCatalog } from '../../app/context';
import { kindCounts } from '../../shared/domain/filters';
import { isKindFilter, KIND_FILTERS } from '../../shared/domain/labels';
import {
  kindOf,
  kindSearch,
  type FindSearch,
  type KindSearch,
} from '../../shared/domain/place';
import type { KindFilter } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { CHOICE, stops, walk } from '../../shared/lib/walk';
import { useTopCounts } from '../../shared/memory/queries';
import { useFound } from '../../shared/search';
import { Tabs } from '../../shared/ui/Tabs';

/**
 * Ряд типов: на телефоне листается вбок до края экрана. Поля по бокам — для рамки фокуса:
 * ряд с прокруткой её срезает.
 */
export const KIND_ROW =
  '-mx-4 w-[calc(100%+2rem)] overflow-x-auto px-4 [scrollbar-width:none] lg:-mx-3 lg:px-3';

/** Типы вкладками, одни у списков, топа и поиска; под ними стоит `KindPanel`. */
export function KindTabs(props: {
  now: KindFilter;
  /** Счётчики; пока их не знают — null. */
  counts: Record<KindFilter, number> | null;
  /** Параметры этой же страницы с другим типом. */
  search(kind: KindFilter): KindSearch;
}) {
  const navigate = useNavigate();
  return (
    <Tabs
      idPrefix="kind"
      label="Тип"
      tabs={KIND_FILTERS.map(([key, name]) => ({
        key,
        name,
        count: props.counts?.[key],
      }))}
      value={props.now}
      onChange={(key) => {
        if (!isKindFilter(key)) return;
        void navigate({ to: '.', search: props.search(key), replace: true });
      }}
    />
  );
}

/** То, что под вкладками типов. */
export function KindPanel(props: { kind: KindFilter; children: ReactNode }) {
  return (
    <div
      id="kind-panel"
      role="tabpanel"
      aria-labelledby={`kind-tab-${props.kind}`}
    >
      {props.children}
    </div>
  );
}

/**
 * Типы отдельным рядом под названием: у топа и поиска нет ни порядка, ни фильтров. → с
 * последнего типа никуда не ведёт: иначе пульт уходил бы в карточку под ним.
 */
function KindLine(props: { children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={row}
      onKeyDown={(e) => walk(e, [stops(row.current, CHOICE)])}
      className={cx(KIND_ROW, 'mb-5 lg:w-[calc(100%+1.5rem)]')}
    >
      {props.children}
    </div>
  );
}

/** Типы топа: сколько в каждом записей. */
export function TopKinds(props: { kind: KindFilter }) {
  return (
    <KindLine>
      <KindTabs now={props.kind} counts={useTopCounts()} search={kindSearch} />
    </KindLine>
  );
}

/**
 * Типы поиска: сколько нашлось в каждом. До запроса чисел нет: под типами история и недавно
 * открытые, и их число читалось бы как «найдено».
 */
export function SearchKinds(props: { search: FindSearch }) {
  const { catalog } = useCatalog();
  const { q = '' } = props.search;
  const { items } = useFound(q);
  return (
    <KindLine>
      <KindTabs
        now={kindOf(props.search)}
        counts={q.trim() ? kindCounts(catalog, q, items) : null}
        search={(kd) => ({ ...kindSearch(kd), ...(q && { q }) })}
      />
    </KindLine>
  );
}
