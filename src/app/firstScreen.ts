import { memoryOptions } from '../shared/memory/queries';
import type { Services } from './services';

/**
 * Готово, когда для первого экрана есть все данные: прочитана память IMDb (жанры, оценки,
 * годы и длина каждой карточки) и каталог пришёл с GitHub. Без сети — то, что лежит на
 * устройстве. Сеть, которая не отвечает, ждут не дольше `limit`. Картинок здесь ещё нет:
 * их ждёт `picturesReady`.
 */
export function firstScreen(
  services: Services,
  { limit = 8000 }: { limit?: number } = {},
): Promise<void> {
  const { backend, config, memoryDisk, catalog, queryClient } = services;
  const { gh, repo } = config.get();
  // Тот же клиент и ключ, что у карточек (useMemory, useGithub).
  const memory = queryClient
    .fetchQuery(
      memoryOptions(backend.github({ tmdb: '', gh, repo }), memoryDisk, repo),
    )
    .catch(() => {});
  // Каталог загружает AuthGate, когда страница нарисована; без токена не придёт ничего.
  const pulled = gh !== '' ? catalog.firstPull() : undefined;
  return Promise.race([
    Promise.all([memory, pulled]).then(() => {}),
    new Promise<void>((resolve) => setTimeout(resolve, limit)),
  ]);
}
