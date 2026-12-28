import { memoryOptions } from '../shared/memory/queries';
import type { Services } from './services';

/**
 * Готово, когда первый экран целый: прочитана память IMDb (жанры, оценки, годы и длина каждой
 * карточки) и пришёл каталог с GitHub. Без сети — что есть на устройстве. Сеть, которая не
 * отвечает, держит не дольше `limit`. И память, и каталог спрашиваются сразу, до первой
 * отрисовки: запрос не ждёт, пока React нарисует страницу.
 */
export function firstScreen(
  services: Services,
  { limit = 8000 }: { limit?: number } = {},
): Promise<void> {
  const { backend, config, memoryDisk, catalog, queryClient } = services;
  const { tmdb, gh, repo } = config.get();
  // Тот же клиент и ключ, что у карточек (useMemory, useGithub).
  const memory = queryClient
    .fetchQuery(
      memoryOptions(backend.github({ tmdb: '', gh, repo }), memoryDisk, repo),
    )
    .catch(() => {});
  // Без входа каталогу взяться неоткуда. AuthGate потом спросит его же и получит этот запрос.
  const pulled = tmdb !== '' && gh !== '' ? catalog.refresh() : undefined;
  return Promise.race([
    Promise.all([memory, pulled]).then(() => {}),
    new Promise<void>((resolve) => setTimeout(resolve, limit)),
  ]);
}
