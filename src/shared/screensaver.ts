import { useCatalog } from '../app/context';
import { screensaverTitles } from './domain/screensaver';
import type { Item } from './domain/types';
import { useFollowFile } from './follow/queries';
import { useMemory } from './memory/queries';

const NONE: readonly Item[] = [];

/**
 * Записи, чьи кадры идут на заставке: «Напотом», нет его — «Топчик», нет и его — топ-250.
 * Невышедшего нет, как на полках и у кубика: с заставки идут смотреть.
 */
export function useScreensaverTitles(): readonly Item[] {
  const { catalog } = useCatalog();
  const { memory } = useMemory();
  const { file } = useFollowFile();
  return screensaverTitles(
    catalog.items.filter((i) => !file?.titles[i.id]?.unreleased),
    memory?.tops.all ?? NONE,
  );
}
