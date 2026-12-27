import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { TmdbImage } from './TmdbImage';

// Сеть мигнула: обе попытки сгорали сразу, и заглушка стояла до нового открытия экрана.
it('a picture lost with the network loads again when the network is back', () => {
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
  fireEvent.error(img()!);
  fireEvent.error(img()!);
  expect(screen.getByText('заглушка')).toBeVisible();
  fireEvent.online(window);
  expect(img()).toHaveAttribute('crossorigin', 'anonymous');
});
