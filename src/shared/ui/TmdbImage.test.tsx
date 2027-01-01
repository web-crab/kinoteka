import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { TmdbImage } from './TmdbImage';

/** Картинка на экране; `fail` — она не загрузилась. */
function show() {
  const { container } = render(
    <TmdbImage
      src="/a.jpg"
      srcSet="/a.jpg 185w"
      sizes="100px"
      className=""
      fallback={<p>заглушка</p>}
    />,
  );
  const img = () => container.querySelector('img');
  return { img, fail: () => fireEvent.error(img()!) };
}

// CDN TMDB отвечает с Access-Control-Allow-Origin только на запрос с Origin и не пишет Vary:
// Origin, на год: картинка, которую старый сайт загрузил без CORS, с CORS из кэша браузера падает.
it('a picture that fails with CORS loads without it, then by its src alone, then gives way to a placeholder', () => {
  const { img, fail } = show();
  expect(img()).toHaveAttribute('crossorigin', 'anonymous');
  fail();
  expect(img()).not.toHaveAttribute('crossorigin');
  expect(img()).toHaveAttribute('srcset', '/a.jpg 185w');
  fail();
  expect(img()).not.toHaveAttribute('srcset');
  expect(img()).toHaveAttribute('src', '/a.jpg');
  fail();
  expect(img()).toBeNull();
  expect(screen.getByText('заглушка')).toBeVisible();
});

// Сеть мигнула: попытки сгорали сразу, и заглушка стояла до нового открытия экрана.
it('a picture lost with the network loads again when the network is back', () => {
  const { img, fail } = show();
  for (let i = 0; i < 3; i++) fail();
  expect(img()).toBeNull();
  fireEvent.online(window);
  expect(img()).toHaveAttribute('crossorigin', 'anonymous');
});
