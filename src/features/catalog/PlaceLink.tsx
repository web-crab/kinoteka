import { Link } from '@tanstack/react-router';
import type { CSSProperties, ReactNode } from 'react';
import { toSearch, type CatalogPlace } from '../../shared/domain/place';

/** A place of the catalog as a link; going there replaces the address: no step of history. */
export function PlaceLink(props: {
  to: CatalogPlace;
  current?: boolean;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <Link
      to="/"
      search={toSearch(props.to)}
      replace
      // The link marks itself: to the router a bare address, which shows the last list,
      // is no list at all. Only an exact match may mark it as well.
      activeOptions={{ exact: true }}
      aria-current={props.current ? 'page' : undefined}
      className={props.className}
      style={props.style}
    >
      {props.children}
    </Link>
  );
}
