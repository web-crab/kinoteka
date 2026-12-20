import { expect } from 'vitest';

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
