import { render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { expect, it } from 'vitest';
import { Window } from './Window';

// The page under a window is inert in a browser; jsdom knows no inert, a disabled button
// stands for it: it cannot take the focus while the window is open.
function Page(props: { open: boolean }) {
  return (
    <StrictMode>
      <button type="button" disabled={props.open}>
        Открыть
      </button>
      {props.open && (
        <Window labelledBy="title" resetKey="a" onEscape={() => {}}>
          <h2 id="title" tabIndex={-1}>
            Окно
          </h2>
        </Window>
      )}
    </StrictMode>
  );
}

it('the focus goes back to what opened the window, also when React mounts it twice (StrictMode)', () => {
  const { rerender } = render(<Page open={false} />);
  const opener = screen.getByRole('button', { name: 'Открыть' });
  opener.focus();
  rerender(<Page open />);
  expect(screen.getByRole('heading', { name: 'Окно' })).toHaveFocus();
  rerender(<Page open={false} />);
  expect(opener).toHaveFocus();
});
