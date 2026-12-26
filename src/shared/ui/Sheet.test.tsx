import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { ServicesProvider } from '../../app/context';
import { createTestServices } from '../../test/renderApp';
import { Sheet } from './Sheet';

const { services } = createTestServices();
const wrapper = ({ children }: { children: ReactNode }) => (
  <ServicesProvider services={services}>{children}</ServicesProvider>
);

it('Sheet closes on Escape and on a backdrop click, not on a panel click', () => {
  const onClose = vi.fn();
  render(
    <Sheet open onClose={onClose}>
      <p>Внутри</p>
    </Sheet>,
    { wrapper },
  );
  const dialog = screen.getByRole('dialog');
  expect(dialog).toHaveAttribute('open');
  fireEvent.click(screen.getByText('Внутри'));
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.click(dialog);
  expect(onClose).toHaveBeenCalledTimes(1);
  const cancel = new Event('cancel', { cancelable: true });
  fireEvent(dialog, cancel);
  expect(onClose).toHaveBeenCalledTimes(2);
  expect(cancel.defaultPrevented).toBe(true);
});
