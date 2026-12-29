/**
 * `ref` большой картинки: загружена к первому кадру — стоит сразу, нет — проявляется, когда
 * загрузится и раскодируется. Спрашивать раньше кадра рано: с `srcset` браузер находит и готовую
 * картинку чуть позже, чем React её вставил.
 */
export function appear(img: HTMLImageElement) {
  const frame = requestAnimationFrame(() => {
    if (img.complete) return;
    const fade = img.animate(
      { opacity: [0, 1] },
      { duration: 400, easing: 'ease-out' },
    );
    // На паузе держит картинку невидимой, поэтому и недогруженной её не видно.
    fade.pause();
    const play = () => fade.play();
    img.decode().then(play, play);
  });
  return () => cancelAnimationFrame(frame);
}
