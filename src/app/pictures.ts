import type { Services } from './services';

const frame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Картинки, которые сейчас на экране. У спрятанной страницы (`Kept`) размеры есть, её не ждать. */
const onScreen = () =>
  [...document.images].filter((img) => {
    if (img.closest('.kept-under')) return false;
    const { width, height, top, right, bottom, left } =
      img.getBoundingClientRect();
    return (
      width > 0 &&
      height > 0 &&
      bottom > 0 &&
      right > 0 &&
      top < innerHeight &&
      left < innerWidth &&
      // Соседний слайд карусели: край на экране, но она его обрезает.
      !img.closest('[inert]')
    );
  });

/**
 * Готово, когда на экране стоят все его картинки, загруженные и раскодированные. Адреса
 * части картинок приходят в ответах TMDB (кадр карусели, страница фильма), поэтому сперва
 * ждёт запросы: те, что начались после `firstScreen` или не успели в его срок. Неудача не держит: на месте картинки заглушка. Дольше `limit` не ждёт.
 */
export async function picturesReady(
  { queryClient, restored }: Services,
  { limit = 5000 }: { limit?: number } = {},
): Promise<void> {
  let late = false;
  const timeout = new Promise<void>((resolve) =>
    setTimeout(() => {
      late = true;
      resolve();
    }, limit),
  );
  const look = async () => {
    // Запросы страницы стоят, пока не прочитана копия с диска, и не считаются идущими.
    await restored;
    while (!late) {
      // React рисует то, что пришло, и браузер начинает загружать новое.
      await frame();
      await frame();
      if (queryClient.isFetching({ queryKey: ['tmdb'] })) continue;
      const waiting = onScreen().filter((img) => !img.complete);
      if (!waiting.length) break;
      await Promise.all(waiting.map((img) => img.decode().catch(() => {})));
    }
    await Promise.all(onScreen().map((img) => img.decode().catch(() => {})));
  };
  await Promise.race([look(), timeout]);
}
