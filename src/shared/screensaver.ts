import { skipToken, useQuery } from '@tanstack/react-query';
import { useCatalog } from '../app/context';
import { screensaverTitles } from './domain/screensaver';
import type { Item, Media } from './domain/types';
import { useFollowFile } from './follow/queries';
import { useMemory } from './memory/queries';
import { useTmdb } from './sources';
import type { TmdbClient } from './tmdb/client';
import { titleOptions } from './tmdb/windowQueries';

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

/**
 * Кадры записи на заставке; нет, пока ответ в пути. Ответ окна — тот же, что откроет страница, но
 * взят как заранее: открытым фильм не считается и не вытесняет с диска те, что открывал человек.
 */
export function useScreensaverStills(
  media: Media,
  id: number,
): readonly string[] | undefined {
  // Тип назван для линтера: клиента он узнаёт по нему (eslint.config.js).
  const tmdb: TmdbClient | null = useTmdb();
  return useQuery({
    queryKey: ['tmdb', 'screensaver', media, id],
    queryFn: tmdb
      ? async ({ client }) =>
          (await client.query(titleOptions(tmdb, media, id))).stills
      : skipToken,
    // Повторяет сам запрос окна.
    retry: false,
  }).data;
}
