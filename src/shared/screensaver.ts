import { useCatalog } from '../app/context';
import { screensaverTitles } from './domain/screensaver';
import type { Item } from './domain/types';
import { useMemory } from './memory/queries';

const NONE: readonly Item[] = [];

/** The titles the screensaver takes its frames from: «Напотом», else «Топчик», else the top 250. */
export function useScreensaverTitles(): readonly Item[] {
  const { catalog } = useCatalog();
  const { memory } = useMemory();
  return screensaverTitles(catalog.items, memory?.tops.all ?? NONE);
}
