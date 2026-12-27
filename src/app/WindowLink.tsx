import { rootRouteId, useRouter, useSearch } from '@tanstack/react-router';
import { createContext, use, useRef, type ReactNode, type Ref } from 'react';
import { readCatalogSearch, type CatalogSearch } from '../shared/domain/place';
import type { Item } from '../shared/domain/types';
import { ownClick } from '../shared/lib/ownClick';
import { useOpen, windowPath, type WindowTo } from './overlay';

interface Scope {
  search: CatalogSearch;
  /** Место каталога, как его пишет адрес: `?st=liked` или пусто. */
  query: string;
}

const ScopeContext = createContext<Scope>({ search: {}, query: '' });

/**
 * Место каталога для всех ссылок на окна, от одной подписки на адрес: окно, открытое или
 * закрытое над тем же местом, здесь ничего не меняет.
 */
export function WindowLinkScope(props: { children: ReactNode }) {
  const router = useRouter();
  const search = useSearch({
    from: rootRouteId,
    select: readCatalogSearch,
    structuralSharing: true,
  });
  const scope: Scope = {
    search,
    query: router.options.stringifySearch(search),
  };
  return <ScopeContext value={scope}>{props.children}</ScopeContext>;
}

const ListContext = createContext<readonly string[] | undefined>(undefined);

/**
 * Записи списка, полными id по порядку, для ссылок внутри него: у окна, открытого с его
 * карточки, есть стрелки к соседям.
 */
export function WindowList(props: {
  ids: readonly string[];
  children: ReactNode;
}) {
  return <ListContext value={props.ids}>{props.children}</ListContext>;
}

/** Пауза, как у ссылок роутера: мышь, прошедшая над рядом карточек, ничего не загружает. */
const PRELOAD_DELAY = 50;

/**
 * Ссылка на окно: настоящий `<a href>` (новая вкладка, скопированный адрес); место каталога
 * идёт с ней, и каталог под окном остаётся как есть; окно загружается заранее по наведению,
 * касанию и фокусу (пульт телевизора). Карточка передаёт свою запись: у окна сразу есть
 * название. Не `<Link>` роутера: тот пересчитывает свой адрес при каждой смене адреса, и
 * телевизор платил бы за каждую карточку при каждом открытом окне. Замер на 409 карточках с
 * процессором, замедленным в 6 раз: открыть и закрыть окно — 50 мс скрипта здесь и 95–105 мс
 * с `<Link>` (19.12.2026). Ещё `<Link>` бросает загрузку по наведению и фокусу, когда
 * карточка рисуется снова (новый объект `state`), и добавляет шаг на уже открытое окно.
 */
export function WindowLink({
  ref,
  ...props
}: {
  to: WindowTo;
  item?: Item;
  ref?: Ref<HTMLAnchorElement>;
  className?: string;
  'aria-label'?: string;
  /** Открытое сейчас окно: ни адреса, ни щелчка (не ссылка), отмечено как текущее. */
  current?: boolean;
  /** Открывается вместо окна на экране, на его шаге истории: «Назад» его минует. */
  replace?: boolean;
  /** Зовётся, когда ссылка открывает своё окно, а не новую вкладку. */
  onOpen?(): void;
  children: ReactNode;
}) {
  const router = useRouter();
  const { search, query } = use(ScopeContext);
  const list = use(ListContext);
  const open = useOpen();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const preload = () => {
    clearTimeout(timer.current);
    router.preloadRoute({ ...props.to, search }).catch(() => {});
  };
  const later = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(preload, PRELOAD_DELAY);
  };
  const cancel = () => clearTimeout(timer.current);
  return (
    <a
      ref={ref}
      href={
        props.current
          ? undefined
          : `${import.meta.env.BASE_URL}${windowPath(props.to).slice(1)}${query}`
      }
      aria-current={props.current ? 'page' : undefined}
      className={props.className}
      aria-label={props['aria-label']}
      onClick={(e) => {
        if (props.current || !ownClick(e)) return;
        e.preventDefault();
        cancel();
        props.onOpen?.();
        // У записи, открытой вместо окна (часть его коллекции), списка нет.
        open(props.to, props.item, {
          replace: props.replace,
          list: props.replace ? undefined : list,
        });
      }}
      onMouseEnter={later}
      onMouseLeave={cancel}
      onFocus={later}
      onBlur={cancel}
      onTouchStart={preload}
    >
      {props.children}
    </a>
  );
}
