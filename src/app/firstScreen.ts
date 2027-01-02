import { sleep } from '../shared/lib/sleep';
import { followOptions } from '../shared/follow/queries';
import { hasKeys } from '../shared/keys';
import { memoryOptions } from '../shared/memory/queries';
import type { CatalogStore } from '../shared/sync/catalogStore';
import type { Services } from './services';

/**
 * Файлы рядом с каталогом: память IMDb для карточек и новости «Ждётся». Зовут и до первой
 * отрисовки (main.tsx), чтобы они читались, пока страница рисуется: запросы те же. До входа
 * спрашивать нечем.
 */
export async function loadFiles(services: Services): Promise<void> {
  const { backend, config, memoryDisk, followDisk, queryClient } = services;
  const cfg = config.get();
  if (!hasKeys(cfg)) return;
  const { gh, repo } = cfg;
  // Тот же клиент и ключи, что у карточек (useMemory, useFollowFile, useGithub).
  const github = backend.github({ tmdb: '', gh, repo });
  await Promise.all([
    queryClient.prefetchQuery(memoryOptions(github, memoryDisk, repo)),
    queryClient.prefetchQuery(followOptions(github, followDisk, repo)),
  ]);
}

/**
 * Каталог пришёл с GitHub или уже не придёт: нет сети или не вошли. Правка, которую не успели
 * отправить в прошлый раз, уходит следом, её не ждут.
 */
async function catalogCame(catalog: CatalogStore): Promise<void> {
  let stop = () => {};
  const came = new Promise<void>((done) => {
    const look = () => {
      if (catalog.get().firstIds) done();
    };
    stop = catalog.subscribe(look);
    look();
  });
  await Promise.race([came, catalog.idle()]);
  stop();
}

/** Как часто смотреть, пришли ли ответы TMDB, мс. */
const LOOK = 50;

/**
 * Готово, когда для первого экрана есть все данные: прочитана память IMDb (жанры, оценки,
 * годы и длина каждой карточки) и новости «Ждётся» (придя позже, они сменили бы карусель на
 * виду), каталог пришёл с GitHub (его просят сами сервисы) и TMDB ответил на то, о чём страница
 * уже спросила: без ответа фильма его страница пуста.
 * Без сети — то, что лежит на устройстве. Сеть, которая не отвечает, ждут не дольше `limit`
 * на всё вместе. Картинок здесь ещё нет: их ждёт `picturesReady`.
 */
export async function firstScreen(
  services: Services,
  { limit = 8000 }: { limit?: number } = {},
): Promise<void> {
  const { catalog, queryClient, restored } = services;
  let late = false;
  const data = async () => {
    // Запросы страницы стоят, пока не прочитана копия с диска (`restored`).
    await Promise.all([loadFiles(services), catalogCame(catalog), restored]);
    while (!late && queryClient.isFetching({ queryKey: ['tmdb'] })) {
      await sleep(LOOK);
    }
  };
  await Promise.race([data(), sleep(limit)]);
  late = true;
}
