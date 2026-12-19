import { expect } from 'vitest';

const CDN = 'https://image.tmdb.org/t/p';

/** The box of a person's photo: 2:3, as TMDB gives the pictures. */
export function expectPhotoShape(box: HTMLElement) {
  expect(box).toHaveClass('aspect-[2/3]');
  expect(box).not.toHaveClass('aspect-square');
  expect(box).not.toHaveClass('rounded-full');
}

/** A person without a photo, or whose photo won't load: a person's icon, no letter, no picture. */
export function expectNoPhoto(box: HTMLElement) {
  expectPhotoShape(box);
  expect(box.querySelector('img')).toBeNull();
  expect(box.querySelector('svg.lucide-user-round')).not.toBeNull();
  expect(box).toHaveTextContent('');
}

/**
 * A person's photo shows whole: a 2:3 box, nothing cut, in the two sizes TMDB has for people.
 * Needs services with CDN addresses (`images: 'cdn'`); jsdom loads no pictures.
 */
export function expectWholePhoto(box: HTMLElement, path: string) {
  expectPhotoShape(box);
  const img = box.querySelector('img');
  expect(img).toHaveAttribute('src', `${CDN}/w185${path}`);
  expect(img).toHaveAttribute(
    'srcset',
    `${CDN}/w185${path} 185w, ${CDN}/h632${path} 421w`,
  );
  expect(img).toHaveClass('object-contain');
  expect(img).not.toHaveClass('object-cover');
}
