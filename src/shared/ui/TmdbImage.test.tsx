import { fireEvent, render, screen } from '@testing-library/react';
import { Activity } from 'react';
import { expect, it } from 'vitest';
import { TmdbImage } from './TmdbImage';

const PICTURE = (
  <TmdbImage
    src="/a.jpg"
    srcSet="/a.jpg 185w"
    sizes="100px"
    className=""
    fallback={<p>заглушка</p>}
  />
);

// Сеть мигнула: попытки сгорали сразу, и заглушка стояла до нового открытия экрана.
it('a picture lost with the network loads again when the network is back', () => {
  const { container } = render(PICTURE);
  const img = () => container.querySelector('img');
  for (let i = 0; i < 3; i++) fireEvent.error(img()!);
  expect(screen.getByText('заглушка')).toBeVisible();
  fireEvent.online(window);
  expect(img()).toHaveAttribute('crossorigin', 'anonymous');
});

// Сеть вернулась, пока страница была спрятана: «Назад» показал бы её с заглушками.
it('a lost picture is tried again when its hidden page is shown', () => {
  const page = (mode: 'visible' | 'hidden') => (
    <Activity mode={mode}>{PICTURE}</Activity>
  );
  const { container, rerender } = render(page('visible'));
  const img = () => container.querySelector('img');
  for (let i = 0; i < 3; i++) fireEvent.error(img()!);
  expect(img()).toBeNull();
  rerender(page('hidden'));
  rerender(page('visible'));
  expect(img()).toHaveAttribute('crossorigin', 'anonymous');
});
