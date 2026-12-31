import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { ConfirmButton } from './ConfirmButton';

it('ConfirmButton asks first and confirms on the second click', async () => {
  const user = userEvent.setup();
  const onConfirm = vi.fn();
  render(
    <ConfirmButton
      label="Удалить из списков"
      confirmLabel="Точно удалить?"
      onConfirm={onConfirm}
    />,
  );
  await user.click(screen.getByRole('button', { name: 'Удалить из списков' }));
  expect(onConfirm).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Точно удалить?' }));
  expect(onConfirm).toHaveBeenCalledTimes(1);
});

it('ConfirmButton takes the focus itself: in Safari a click gives a button none, and it would never blur', () => {
  render(
    <ConfirmButton
      label="Выйти"
      confirmLabel="Точно выйти?"
      onConfirm={() => {}}
    />,
  );
  // В отличие от userEvent, фокуса не даёт — как Safari.
  fireEvent.click(screen.getByRole('button', { name: 'Выйти' }));
  expect(screen.getByRole('button', { name: 'Точно выйти?' })).toHaveFocus();
});

it('ConfirmButton forgets the question when focus leaves', async () => {
  const user = userEvent.setup();
  render(
    <>
      <ConfirmButton
        label="Выйти"
        confirmLabel="Точно выйти?"
        onConfirm={() => {}}
      />
      <button type="button">Другое</button>
    </>,
  );
  await user.click(screen.getByRole('button', { name: 'Выйти' }));
  expect(screen.getByRole('button', { name: 'Точно выйти?' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Другое' }));
  expect(screen.getByRole('button', { name: 'Выйти' })).toBeVisible();
});
