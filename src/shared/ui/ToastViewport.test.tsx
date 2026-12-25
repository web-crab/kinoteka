import { act, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ServicesProvider } from '../../app/context';
import { createTestServices } from '../../test/renderApp';
import { Sheet } from './Sheet';
import { ToastViewport } from './ToastViewport';

afterEach(() => vi.useRealTimers());

it('ToastViewport shows the text and hides it after 2600 ms', () => {
  vi.useFakeTimers();
  const { services } = createTestServices();
  render(
    <ServicesProvider services={services}>
      <ToastViewport />
    </ServicesProvider>,
  );
  const status = screen.getByRole('status');
  expect(status).toHaveAttribute('data-visible', 'false');
  act(() => services.notify('Готово'));
  expect(status).toHaveTextContent('Готово');
  expect(status).toHaveAttribute('data-visible', 'true');
  act(() => vi.advanceTimersByTime(2599));
  expect(status).toHaveAttribute('data-visible', 'true');
  act(() => vi.advanceTimersByTime(1));
  expect(status).toHaveAttribute('data-visible', 'false');
});

it('a toast shows inside the open sheet, above its backdrop', () => {
  const { services } = createTestServices();
  render(
    <ServicesProvider services={services}>
      <ToastViewport />
      <Sheet open onClose={() => {}}>
        <p>Шторка</p>
      </Sheet>
    </ServicesProvider>,
  );
  act(() => services.notify('Сохранено'));
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByRole('status')).toHaveTextContent('Сохранено');
  const page = screen
    .getAllByRole('status')
    .find((el) => !dialog.contains(el))!;
  expect(page).toHaveTextContent('');
  expect(page).toHaveAttribute('data-visible', 'false');
});

it('a sheet opened after the toast is gone does not show it again', () => {
  vi.useFakeTimers();
  const { services } = createTestServices();
  const page = (open: boolean) => (
    <ServicesProvider services={services}>
      <ToastViewport />
      {open && (
        <Sheet open onClose={() => {}}>
          <p>Шторка</p>
        </Sheet>
      )}
    </ServicesProvider>
  );
  const view = render(page(false));
  act(() => services.notify('Тег удалён'));
  act(() => vi.advanceTimersByTime(2600));
  view.rerender(page(true));
  const status = within(screen.getByRole('dialog')).getByRole('status');
  expect(status).toHaveAttribute('data-visible', 'false');
});
