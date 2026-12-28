import { sleep } from '../shared/lib/sleep';
import { memoryOptions } from '../shared/memory/queries';
import type { Services } from './services';

/**
 * Память IMDb для карточек. Зовут её и до первой отрисовки (main.tsx), чтобы она читалась,
 * пока страница рисуется: запрос один и тот же.
 */
export async function loadMemory(services: Services): Promise<void> {
  const { backend, config, memoryDisk, queryClient } = services;
  const { gh, repo } = config.get();
  // Тот же клиент и ключ, что у карточек (useMemory, useGithub).
  const github = backend.github({ tmdb: '', gh, repo });
  await queryClient.prefetchQuery(memoryOptions(github, memoryDisk, repo));
}

/**
 * Готово, когда для первого экрана есть все данные: прочитана память IMDb (жанры, оценки,
 * годы и длина каждой карточки) и каталог пришёл с GitHub; его загрузку уже начал AuthGate.
 * Без сети — то, что лежит на устройстве. Сеть, которая не отвечает, ждут не дольше `limit`.
 * Картинок здесь ещё нет: их ждёт `picturesReady`.
 */
export function firstScreen(
  services: Services,
  { limit = 8000 }: { limit?: number } = {},
): Promise<void> {
  return Promise.race([
    Promise.all([loadMemory(services), services.catalog.idle()]).then(() => {}),
    sleep(limit),
  ]);
}
