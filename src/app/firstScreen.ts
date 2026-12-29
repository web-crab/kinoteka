import { sleep } from '../shared/lib/sleep';
import { memoryOptions } from '../shared/memory/queries';
import type { CatalogStore } from '../shared/sync/catalogStore';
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
 * Каталог пришёл с GitHub или уже не придёт: нет сети или токена. Правка, которую не успели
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

/** Как часто смотреть, пришли ли ответы, мс. */
const LOOK = 50;

/** Чего ждёт первый экран из уже спрошенного: ответы TMDB и новости «Ждётся». */
const AWAITED: readonly unknown[] = ['tmdb', 'follow'];

/**
 * Готово, когда для первого экрана есть все данные: прочитана память IMDb (жанры, оценки,
 * годы и длина каждой карточки), каталог пришёл с GitHub (его загрузку уже начал AuthGate) и
 * TMDB ответил на то, о чём страница уже спросила: без ответа фильма его страница пуста. Так же
 * ждёт и follow.json: придя позже, он сменил бы карусель на виду.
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
    await Promise.all([loadMemory(services), catalogCame(catalog), restored]);
    while (
      !late &&
      queryClient.isFetching({
        predicate: (q) => AWAITED.includes(q.queryKey[0]),
      })
    ) {
      await sleep(LOOK);
    }
  };
  await Promise.race([data(), sleep(limit)]);
  late = true;
}
