import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { expect, it } from 'vitest';
import type { AppRouter } from '../../app/router';
import { renderApp } from '../../test/renderApp';

const frames = () => screen.findByRole('region', { name: 'Кадры' });
const viewer = () => screen.findByRole('dialog', { name: 'Кадры' });
/** The address without the base and the step of history it is on. */
const at = (router: AppRouter) => ({
  path: router.state.location.pathname,
  search: router.state.location.search,
  step: router.state.location.state.__TSR_index,
});
const cdn = (size: string, path: string) =>
  `https://image.tmdb.org/t/p/${size}${path}`;

it('the frames close the window, after «Похожее»: one row of four, the rest counted on the last', async () => {
  await renderApp({ path: '/movie/603', images: 'cdn' });
  const section = await frames();
  const window = screen.getByRole('dialog', { name: 'Матрица' });
  // «Похожее» comes once IMDb's scores of its titles are known.
  await within(window).findByRole('region', { name: 'Похожее' });
  const parts = within(window)
    .getAllByRole('region')
    .map((r) => r.getAttribute('aria-label'));
  expect(parts.slice(-2)).toEqual(['Похожее', 'Кадры']);
  expect(within(section).getByRole('heading', { name: 'Кадры' })).toBeVisible();
  const tiles = within(section).getAllByRole('button');
  expect(tiles.map((b) => b.getAttribute('aria-label'))).toEqual([
    'Кадр 1 из 19',
    'Кадр 2 из 19',
    'Кадр 3 из 19',
    'Кадр 4 из 19',
  ]);
  const img = tiles[0]!.querySelector('img');
  expect(img).toHaveAttribute(
    'src',
    cdn('w300', '/tlm8UkiQsitc8rSuIAscQDCnP8d.jpg'),
  );
  expect(img).toHaveAttribute(
    'srcset',
    `${cdn('w300', '/tlm8UkiQsitc8rSuIAscQDCnP8d.jpg')} 300w, ${cdn('w780', '/tlm8UkiQsitc8rSuIAscQDCnP8d.jpg')} 780w`,
  );
  expect(img).toHaveAttribute('loading', 'lazy');
  // A phone has three in its row (CSS hides the fourth): the third counts the rest there.
  expect(tiles[3]).toHaveTextContent('+15');
  expect(tiles[2]).toHaveTextContent('+16');
});

it('a series has its frames too', async () => {
  await renderApp({ path: '/tv/1399' });
  expect(
    within(await frames()).getByRole('button', { name: 'Кадр 1 из 20' }),
  ).toBeVisible();
});

it('no frames, no part', async () => {
  await renderApp({ path: '/movie/13' });
  // The header comes with TMDB's answer, and the frames with it.
  await screen.findByTestId('window-poster');
  expect(screen.queryByRole('region', { name: 'Кадры' })).toBeNull();
});

it('a frame opens over the window, the whole screen, a step of history; «Закрыть» is a step back', async () => {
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
  // The big pictures; the strip under them has its own, small.
  const pictures = [...v.querySelectorAll('img')].filter((i) =>
    i.src.includes('/w1280/'),
  );
  expect(pictures).toHaveLength(19);
  expect(pictures[2]).toHaveAttribute(
    'src',
    cdn('w1280', '/ncEsesgOJDNrTUED89hYbA117wo.jpg'),
  );
  expect(pictures[2]).toHaveAttribute(
    'srcset',
    `${cdn('w780', '/ncEsesgOJDNrTUED89hYbA117wo.jpg')} 780w, ${cdn('w1280', '/ncEsesgOJDNrTUED89hYbA117wo.jpg')} 1280w`,
  );
  expect(pictures[2]).toHaveAttribute('loading', 'lazy');

  await user.click(within(v).getByRole('button', { name: 'Закрыть' }));
  await waitFor(() =>
    expect(at(router)).toMatchObject({ path: '/movie/603', step: 1 }),
  );
  expect(screen.queryByRole('dialog', { name: 'Кадры' })).toBeNull();
  expect(screen.getByRole('dialog', { name: 'Матрица' })).toBeVisible();
  // Back along the history, not a new step.
  expect(router.history.length).toBe(3);
});

it('← and → go between the frames, keys and the wide zones at the sides, not past the ends', async () => {
  const { user } = await renderApp({ path: '/movie/603/stills?n=1' });
  const v = await viewer();
  expect(within(v).getByText('1 / 19')).toBeVisible();
  expect(
    within(v).queryByRole('button', { name: 'Предыдущий кадр' }),
  ).toBeNull();
  const next = within(v).getByRole('button', { name: 'Следующий кадр' });
  // 30 % of the width from the edge.
  expect(next).toHaveStyle({ width: '30%' });
  await user.click(next);
  expect(within(v).getByText('2 / 19')).toBeVisible();
  await user.keyboard('{ArrowRight}');
  expect(within(v).getByText('3 / 19')).toBeVisible();
  await user.keyboard('{ArrowLeft}');
  await user.click(within(v).getByRole('button', { name: 'Предыдущий кадр' }));
  expect(within(v).getByText('1 / 19')).toBeVisible();
  await user.keyboard('{ArrowLeft}');
  expect(within(v).getByText('1 / 19')).toBeVisible();
});

it('the last frame has no next one; a number past the end shows the last', async () => {
  await renderApp({ path: '/movie/603/stills?n=99' });
  const v = await viewer();
  expect(within(v).getByText('19 / 19')).toBeVisible();
  expect(
    within(v).queryByRole('button', { name: 'Следующий кадр' }),
  ).toBeNull();
});

it('Esc closes the frames, not the window beneath them', async () => {
  const { user, router } = await renderApp({
    path: '/movie/603/stills?n=2',
    beneath: ['/', '/movie/603'],
  });
  const v = await viewer();
  // The window's own Esc stays quiet under the frames…
  await user.keyboard('{Escape}');
  expect(at(router)).toMatchObject({ path: '/movie/603/stills', step: 2 });
  // …the modal dialog's cancel (the browser's Esc) is one step back.
  const cancel = new Event('cancel', { cancelable: true });
  fireEvent(v, cancel);
  expect(cancel.defaultPrevented).toBe(true);
  await waitFor(() =>
    expect(at(router)).toMatchObject({ path: '/movie/603', step: 1 }),
  );
});

it('a link straight to the frames: closing them leaves their window', async () => {
  const { user, router } = await renderApp({ path: '/movie/603/stills?n=2' });
  await user.click(
    within(await viewer()).getByRole('button', { name: 'Закрыть' }),
  );
  await waitFor(() =>
    expect(at(router)).toMatchObject({ path: '/movie/603', step: 0 }),
  );
  expect(await screen.findByRole('dialog', { name: 'Матрица' })).toBeVisible();
});

it('a toast shows over the frames', async () => {
  const { services } = await renderApp({ path: '/movie/603/stills?n=1' });
  const v = await viewer();
  act(() => services.notify('Сохранено'));
  expect(within(v).getByRole('status')).toHaveTextContent('Сохранено');
});

it('under the open frame a strip of all the frames, as in Telegram: the open one marked, a click opens another', async () => {
  const { user } = await renderApp({
    path: '/movie/603/stills?n=3',
    images: 'cdn',
  });
  const v = await viewer();
  const strip = within(v).getByRole('group', { name: 'Все кадры' });
  const thumbs = within(strip).getAllByRole('button');
  expect(thumbs).toHaveLength(19);
  const marked = () =>
    thumbs
      .filter((t) => t.hasAttribute('aria-current'))
      .map((t) => t.ariaLabel);
  expect(marked()).toEqual(['Кадр 3 из 19']);
  expect(thumbs[2]!.querySelector('img')).toHaveAttribute(
    'src',
    cdn('w300', '/ncEsesgOJDNrTUED89hYbA117wo.jpg'),
  );
  // Only the open one is in the Tab order: the arrows go along the strip.
  expect(thumbs.map((t) => t.tabIndex)).toEqual(
    thumbs.map((_, i) => (i === 2 ? 0 : -1)),
  );

  await user.click(thumbs[6]!);
  expect(within(v).getByText('7 / 19')).toBeVisible();
  expect(marked()).toEqual(['Кадр 7 из 19']);
  await user.keyboard('{ArrowRight}');
  expect(marked()).toEqual(['Кадр 8 из 19']);
  expect(thumbs[7]).toHaveAttribute('tabindex', '0');
});
