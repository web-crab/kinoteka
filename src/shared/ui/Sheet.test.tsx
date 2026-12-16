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

it('Sheet scrolls to the top when resetKey changes', () => {
  const sheet = (key: string) => (
    <Sheet open onClose={() => {}} resetKey={key}>
      <p>Текст</p>
    </Sheet>
  );
  const { rerender } = render(sheet('/movie/603'), { wrapper });
  const panel = screen.getByText('Текст').closest('[data-sheet-panel]')!;
  panel.scrollTop = 120;
  rerender(sheet('/movie/603'));
  expect(panel.scrollTop).toBe(120);
  rerender(sheet('/movie/604'));
  expect(panel.scrollTop).toBe(0);
});

it('Sheet opens and closes the dialog with the open prop', () => {
  const sheet = (open: boolean) => (
    <Sheet open={open} onClose={() => {}}>
      <p>Текст</p>
    </Sheet>
  );
  const { rerender, container } = render(sheet(false), { wrapper });
  const dialog = container.querySelector('dialog')!;
  expect(dialog).not.toHaveAttribute('open');
  rerender(sheet(true));
  expect(dialog).toHaveAttribute('open');
  rerender(sheet(false));
  expect(dialog).not.toHaveAttribute('open');
});
