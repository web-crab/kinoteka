import { useNavigate } from '@tanstack/react-router';
import { useRef, type ReactNode } from 'react';
import { isKindFilter, KIND_FILTERS } from '../../shared/domain/labels';
import type { KindSearch } from '../../shared/domain/place';
import type { KindFilter } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { CHOICE, stops, walk } from '../../shared/lib/walk';
import { Tabs } from '../../shared/ui/Tabs';

/**
 * Ряд типов: на телефоне листается вбок до края экрана. Поля по бокам — для рамки фокуса:
 * ряд с прокруткой её срезает.
 */
export const KIND_ROW =
  '-mx-4 overflow-x-auto px-4 [scrollbar-width:none] lg:-mx-3 lg:px-3';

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
export function KindRow(props: { children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={row}
      onKeyDown={(e) => walk(e, [stops(row.current, CHOICE)])}
      className={cx(KIND_ROW, 'mb-5')}
    >
      {props.children}
    </div>
  );
}
