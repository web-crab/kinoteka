import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { Tabs } from './Tabs';

it('← and → walk the tabs and choose nothing; ↓ is left to the page', async () => {
  const onChange = vi.fn();
  const user = userEvent.setup();
  render(
    <Tabs
      idPrefix="t"
      label="Тип"
      tabs={[
        { key: 'a', name: 'Всё' },
        { key: 'b', name: 'Фильмы' },
      ]}
      value="a"
      onChange={onChange}
    />,
  );
  const [first, second] = screen.getAllByRole('tab');
  await user.tab();
  await user.keyboard('{ArrowRight}');
  expect(second).toHaveFocus();
  await user.keyboard('{ArrowRight}');
  expect(second).toHaveFocus();
  await user.keyboard('{ArrowLeft}');
  expect(first).toHaveFocus();
  expect(onChange).not.toHaveBeenCalled();
  const down = new KeyboardEvent('keydown', {
    key: 'ArrowDown',
    bubbles: true,
    cancelable: true,
  });
  first!.dispatchEvent(down);
  expect(down.defaultPrevented).toBe(false);
});
