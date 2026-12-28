import { useNavigate } from '@tanstack/react-router';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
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

/** Поле ряда с краю, px: ближе к краю выбранный тип не стоит. */
const EDGE = 16;

/**
 * Прокручивает ряд типов, если выбранный за его краем: новая страница и перезагрузка
 * начинают ряд сначала. Не `scrollIntoView`: он сдвинул бы и страницу, которую «Назад» вернул
 * на место.
 */
function showKind(kind: KindFilter) {
  const tab = document.getElementById(`kind-tab-${kind}`);
  const row = tab?.closest('[role=tablist]')?.parentElement;
  if (!tab || !row) return;
  const at = tab.getBoundingClientRect();
  const box = row.getBoundingClientRect();
  const left = at.left - box.left - EDGE;
  const right = at.right - box.right + EDGE;
  if (left < 0) row.scrollLeft += left;
  else if (right > 0) row.scrollLeft += right;
}

/**
 * Типы вкладками, одни у списков, топа и поиска; под ними стоит `KindPanel`, а вокруг —
 * ряд, который листается (`KIND_ROW`).
 */
export function KindTabs(props: {
  now: KindFilter;
  /** Счётчики; пока их не знают — null. */
  counts: Record<KindFilter, number> | null;
  /** Параметры этой же страницы с другим типом. */
  search(kind: KindFilter): KindSearch;
}) {
  const { now } = props;
  const navigate = useNavigate();
  // Счётчики топа приходят с памятью позже вкладок и раздвигают их.
  const counted = props.counts !== null;
  useLayoutEffect(() => showKind(now), [now, counted]);
  return (
    <Tabs
      idPrefix="kind"
      label="Тип"
      tabs={KIND_FILTERS.map(([key, name]) => ({
        key,
        name,
        count: props.counts?.[key],
      }))}
      value={now}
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
 *
 * `page` — метка для роутера: прокрутку элемента он переносит на следующую страницу по его
 * месту в разметке, и без метки ряд топа вставал бы туда, где стоял ряд поиска.
 */
export function KindRow(props: {
  page: 'top' | 'search';
  children: ReactNode;
}) {
  const row = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={row}
      data-scroll-restoration-id={`kind-${props.page}`}
      onKeyDown={(e) => walk(e, [stops(row.current, CHOICE)])}
      className={cx(KIND_ROW, 'mb-5')}
    >
      {props.children}
    </div>
  );
}
