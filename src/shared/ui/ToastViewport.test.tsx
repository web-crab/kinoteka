import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ServicesProvider } from '../../app/context';
import { UNDO_TOAST_MS } from '../../app/services';
import { createTestServices } from '../../test/renderApp';
import { ToastViewport } from './ToastViewport';
import { useModal } from './useModal';

function Sheet() {
  const [ref, id] = useModal();
  return (
    <dialog ref={ref}>
      <ToastViewport sheetId={id} />
    </dialog>
  );
}

afterEach(() => vi.useRealTimers());

it('a toast shows inside the open sheet, above its backdrop', () => {
  const { services } = createTestServices();
  render(
    <ServicesProvider services={services}>
      <ToastViewport />
      <Sheet />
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
      {open && <Sheet />}
    </ServicesProvider>
  );
  const view = render(page(false));
  act(() => services.notify('Тег удалён'));
  act(() => vi.advanceTimersByTime(2600));
  view.rerender(page(true));
  const status = within(screen.getByRole('dialog')).getByRole('status');
  expect(status).toHaveAttribute('data-visible', 'false');
});

it('a toast waits while the pointer or focus is on its «Отменить»', () => {
  vi.useFakeTimers();
  const { services } = createTestServices();
  render(
    <ServicesProvider services={services}>
      <ToastViewport />
    </ServicesProvider>,
  );
  act(() => services.notify('Тег удалён', { undo: () => {} }));
  const undo = screen.getByRole('button', { name: 'Отменить' });
  const status = screen.getByRole('status');
  for (const [come, go] of [
    [fireEvent.pointerEnter, fireEvent.pointerLeave],
    [fireEvent.focus, fireEvent.blur],
  ] as const) {
    act(() => vi.advanceTimersByTime(2000));
    come(undo);
    act(() => vi.advanceTimersByTime(60_000));
    expect(status).toHaveAttribute('data-visible', 'true');
    go(undo);
  }
  act(() => vi.advanceTimersByTime(UNDO_TOAST_MS - 1));
  expect(status).toHaveAttribute('data-visible', 'true');
  act(() => vi.advanceTimersByTime(1));
  expect(status).toHaveAttribute('data-visible', 'false');
});

it('a faded toast leaves its button out of the way of Tab', () => {
  vi.useFakeTimers();
  const { services } = createTestServices();
  render(
    <ServicesProvider services={services}>
      <ToastViewport />
    </ServicesProvider>,
  );
  act(() => services.notify('Тег удалён', { undo: () => {} }));
  const undo = screen.getByRole('button', { name: 'Отменить' });
  expect(undo.tabIndex).toBe(0);
  act(() => vi.advanceTimersByTime(UNDO_TOAST_MS));
  expect(undo.tabIndex).toBe(-1);
});
