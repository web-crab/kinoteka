import { useSimilar } from '../../shared/similar';
import type { TitleWindow } from '../../shared/tmdb/window';
import { CatalogGrid } from '../catalog/CatalogGrid';

/** «Похожее»: отдельно от страницы, чтобы пятёрка собралась один раз, при появлении. */
export function Similar(props: { data: TitleWindow }) {
  return <CatalogGrid name="Похожее" cards={useSimilar(props.data)} dimSeen />;
}
