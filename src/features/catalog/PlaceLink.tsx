import { Link } from '@tanstack/react-router';
import type { CSSProperties, ReactNode } from 'react';
import { toSearch, type CatalogPlace } from '../../shared/domain/place';
import { ownClick } from '../../shared/lib/ownClick';
import { useGoTo } from './useGoTo';

/** Место каталога ссылкой; шаг это истории или замена адреса, решает `useGoTo`. */
export function PlaceLink(props: {
  to: CatalogPlace;
  current?: boolean;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const goTo = useGoTo();
  return (
    <Link
      to="/"
      search={toSearch(props.to)}
      onClick={(e) => {
        if (!ownClick(e)) return;
        e.preventDefault();
        goTo(props.to);
      }}
      // Ссылка отмечает себя сама: пустой адрес, который показывает главную, для роутера —
      // не список. Отметить её может ещё только точное совпадение.
      activeOptions={{ exact: true }}
      aria-current={props.current ? 'page' : undefined}
      className={props.className}
      style={props.style}
    >
      {props.children}
    </Link>
  );
}
