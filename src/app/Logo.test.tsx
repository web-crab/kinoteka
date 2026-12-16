import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { Logo } from './Logo';

it('renders the logo', () => {
  render(<Logo />);
  expect(screen.getByRole('heading', { name: 'Кинотека' })).toBeInTheDocument();
});
