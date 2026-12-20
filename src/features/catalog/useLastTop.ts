import { useCatalogPlace, useServices } from '../../app/context';
import { isKindFilter } from '../../shared/domain/labels';
import { LAST_TOP } from '../../shared/domain/place';
import type { KindFilter } from '../../shared/domain/types';

/** The top a way into the tops opens: the one on screen, else the last opened, else «Всё». */
export function useLastTop(): KindFilter {
  const place = useCatalogPlace();
  const { kv } = useServices();
  // React Compiler keeps the answer by `kv` and `place.top`. The last top changes only in a
  // top, and leaving it changes `place.top`: the device's value is read anew. An early
  // return for a top would leave the read keyed by `kv` alone, never read again.
  const last = kv.get<unknown>(LAST_TOP, 'all');
  return place.top ?? (isKindFilter(last) ? last : 'all');
}
