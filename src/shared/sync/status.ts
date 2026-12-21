import type { CatalogState } from './catalogStore';

/** What the dot by the gear says. */
export type SyncStatus = 'saved' | 'busy' | 'error' | 'offline';

export const SYNC_NAMES: Record<SyncStatus, string> = {
  saved: 'Сохранено',
  busy: 'Сохраняю…',
  error: 'Не сохранено',
  offline: 'Нет сети',
};

/**
 * The state of the catalog's sync as one of four: work under way first (it will end in one
 * of the others), then no network (the browser's word, or GitHub not reached), then changes
 * that were refused.
 */
export function syncStatus(
  state: Pick<CatalogState, 'sync' | 'unsaved'>,
  online: boolean,
): SyncStatus {
  if (state.sync === 'Сохраняю…' || state.sync === 'Загружаю…') return 'busy';
  if (!online || state.sync === 'Нет связи') return 'offline';
  if (state.unsaved > 0 || state.sync === 'Не сохранено') return 'error';
  return 'saved';
}
