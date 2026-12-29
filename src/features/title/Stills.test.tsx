import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { AppRouter } from '../../app/router';
import fixture from '../../backend/fixtures/catalog.json';
import { fix } from '../../shared/domain/catalog';
import { renderApp } from '../../test/renderApp';

const frames = () => screen.findByRole('region', { name: 'Кадры' });
const viewer = () => screen.findByRole('dialog', { name: 'Кадры' });
/** Адрес без базы и шаг истории, на котором он стоит. */
const at = (router: AppRouter) => ({
  path: router.state.location.pathname,
  search: router.state.location.search,
  step: router.state.location.state.__TSR_index,
});

it('a frame opens over the page, the whole screen, a step of history; «Закрыть» is a step back', async () => {
  const { user, router } = await renderApp({
    path: '/movie/603',
    beneath: ['/'],
    images: 'cdn',
  });
  await user.click(
    within(await frames()).getByRole('button', { name: 'Кадр 3 из 19' }),
  );
  const v = await viewer();
  expect(at(router)).toMatchObject({
    path: '/movie/603/stills',
    search: { n: 3 },
    step: 2,
  });
  expect(within(v).getByText('3 / 19')).toBeVisible();

  await user.click(within(v).getByRole('button', { name: 'Закрыть' }));
  await waitFor(() =>
    expect(at(router)).toMatchObject({ path: '/movie/603', step: 1 }),
  );
  expect(screen.queryByRole('dialog', { name: 'Кадры' })).toBeNull();
  expect(screen.getByRole('main', { name: 'Матрица' })).toBeVisible();
  // Назад по истории, а не новый шаг.
  expect(router.history.length).toBe(3);
});

const poster = () =>
  screen.findByRole('button', { name: 'Постер во весь экран' });

it('the poster opens over the page, a step of history; a click on it is a step back', async () => {
  const { user, router } = await renderApp({
    path: '/movie/603',
    beneath: ['/'],
  });
  await user.click(await poster());
  const v = await screen.findByRole('dialog', { name: 'Постер' });
  expect(at(router)).toMatchObject({ path: '/movie/603/poster', step: 2 });
  await user.click(v);
  await waitFor(() =>
    expect(at(router)).toMatchObject({ path: '/movie/603', step: 1 }),
  );
  expect(screen.queryByRole('dialog', { name: 'Постер' })).toBeNull();
});

it('the second click of a double one does not close the poster it opened', async () => {
  const { user, router } = await renderApp({ path: '/movie/603' });
  await user.click(await poster());
  const v = await screen.findByRole('dialog', { name: 'Постер' });
  fireEvent.click(v, { detail: 2 });
  expect(at(router)).toMatchObject({ path: '/movie/603/poster', step: 1 });
});

// Фокус в нём сразу на «Закрыть», а удержанную клавишу браузер повторяет нажатиями.
it('a held OK opens the poster and does not close it', async () => {
  const { user } = await renderApp({ path: '/movie/603' });
  await user.click(await poster());
  const v = await screen.findByRole('dialog', { name: 'Постер' });
  const close = within(v).getByRole('button', { name: 'Закрыть' });
  expect(fireEvent.keyDown(close, { key: 'Enter', repeat: true })).toBe(false);
});

it('the open poster is the one in the header, even if TMDB has another now', async () => {
  const catalog = fix(structuredClone(fixture));
  catalog.items.find((i) => i.id === 'movie:603')!.poster = '/old.jpg';
  const { user } = await renderApp({
    path: '/movie/603',
    images: 'cdn',
    catalog,
  });
  await user.click(await poster());
  const v = await screen.findByRole('dialog', { name: 'Постер' });
  for (const img of v.querySelectorAll('img')) {
    expect(img).toHaveAttribute('src', expect.stringContaining('/old.jpg'));
  }
  expect(v.querySelectorAll('img')).toHaveLength(2);
});

const player = (v: HTMLElement) => v.querySelector('iframe');

it('«Трейлер» opens the trailer over the page, a step of history; «Закрыть» is a step back and the player goes', async () => {
  const { user, router } = await renderApp({
    path: '/movie/603',
    beneath: ['/'],
  });
  await user.click(await screen.findByRole('button', { name: 'Трейлер' }));
  const v = await screen.findByRole('dialog', { name: 'Трейлер' });
  expect(at(router)).toMatchObject({ path: '/movie/603/trailer', step: 2 });
  expect(player(v)).toHaveAttribute(
    'src',
    expect.stringMatching(
      /^https:\/\/www\.youtube-nocookie\.com\/embed\/vKQi3bBA1y8\?/,
    ),
  );
  await user.click(within(v).getByRole('button', { name: 'Закрыть' }));
  await waitFor(() =>
    expect(at(router)).toMatchObject({ path: '/movie/603', step: 1 }),
  );
  expect(document.querySelector('iframe')).toBeNull();
});

it('the last frame has no next one; a number past the end shows the last', async () => {
  await renderApp({ path: '/movie/603/stills?n=99' });
  const v = await viewer();
  expect(within(v).getByText('19 / 19')).toBeVisible();
  expect(
    within(v).queryByRole('button', { name: 'Следующий кадр' }),
  ).toBeNull();
});

it('Esc closes the frames: one step back', async () => {
  const { router } = await renderApp({
    path: '/movie/603/stills?n=2',
    beneath: ['/', '/movie/603'],
  });
  const v = await viewer();
  // В jsdom Esc не шлёт cancel, как браузер: шлём сами.
  const cancel = new Event('cancel', { cancelable: true });
  fireEvent(v, cancel);
  expect(cancel.defaultPrevented).toBe(true);
  await waitFor(() =>
    expect(at(router)).toMatchObject({ path: '/movie/603', step: 1 }),
  );
});

it('a link straight to the frames: closing them leaves their page', async () => {
  const { user, router } = await renderApp({ path: '/movie/603/stills?n=2' });
  await user.click(
    within(await viewer()).getByRole('button', { name: 'Закрыть' }),
  );
  await waitFor(() =>
    expect(at(router)).toMatchObject({
      path: '/movie/603',
      search: {},
      step: 0,
    }),
  );
  expect(await screen.findByRole('main', { name: 'Матрица' })).toBeVisible();
});

it('the focus on the strip goes with the open frame when the arrows turn the frames', async () => {
  const { user } = await renderApp({
    path: '/movie/603/stills?n=3',
    images: 'cdn',
  });
  const strip = within(await viewer()).getByRole('group', {
    name: 'Все кадры',
  });
  const thumb = (n: number) =>
    within(strip).getByRole('button', { name: `Кадр ${n} из 19` });
  thumb(3).focus();
  await user.keyboard('{ArrowRight}');
  expect(thumb(4)).toHaveFocus();
  await user.keyboard('{ArrowLeft}{ArrowLeft}');
  expect(thumb(2)).toHaveFocus();
});

it('a big frame that fails in every size gives way to w1280 alone, then to the icon', async () => {
  await renderApp({
    path: '/movie/603/stills',
    beneath: ['/'],
    images: 'cdn',
  });
  const v = await viewer();
  await waitFor(() => expect(v.querySelector('img')).not.toBeNull());
  const cell = v.querySelector('img')!.parentElement!;
  const big = () => cell.querySelector('img[src*="/w1280/"]');
  // Из набора — дважды: с CORS и без него.
  fireEvent.error(big()!);
  fireEvent.error(big()!);
  expect(big()).not.toHaveAttribute('srcset');
  fireEvent.error(big()!);
  expect(big()).toBeNull();
  expect(cell.querySelector('svg')).not.toBeNull();
});

// clientWidth округлён, а шаг прокрутки дробный (телефон 1080 точек при плотности 2,625): к
// двадцатой картинке расхождение перерастало допуск, и счётчик вставал.
it('the counter follows a swipe on a screen of a fractional width', async () => {
  await renderApp({ path: '/movie/603/stills', images: 'cdn' });
  const v = await viewer();
  await within(v).findByText('1 / 19');
  const track = v.querySelector('.snap-x')!;
  const width = 411.49;
  Object.defineProperty(track, 'clientWidth', { value: 411 });
  track.getBoundingClientRect = () => new DOMRect(0, 0, width, 800);
  track.scrollLeft = 18 * width;
  fireEvent.scroll(track);
  expect(within(v).getByText('19 / 19')).toBeVisible();
});
