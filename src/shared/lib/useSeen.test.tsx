import { render } from '@testing-library/react';
import { useRef } from 'react';
import { expect, it, onTestFinished, vi } from 'vitest';
import { useSeen } from './useSeen';

function Card() {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useSeen(ref);
  return <span ref={ref}>{seen ? 'seen' : 'not yet'}</span>;
}

function watch() {
  const options: (IntersectionObserverInit | undefined)[] = [];
  class Spy {
    constructor(
      _: IntersectionObserverCallback,
      init?: IntersectionObserverInit,
    ) {
      options.push(init);
    }
    observe() {}
    disconnect() {}
  }
  vi.stubGlobal('IntersectionObserver', Spy);
  onTestFinished(() => void vi.unstubAllGlobals());
  return options;
}

it('in a window, the 300 px head start counts from the window, which scrolls itself', () => {
  const options = watch();
  const { container } = render(
    <section className="window">
      <Card />
    </section>,
  );
  expect(options).toEqual([
    { root: container.querySelector('.window'), rootMargin: '300px' },
  ]);
});

it('in the page, from the viewport', () => {
  const options = watch();
  render(<Card />);
  expect(options).toEqual([{ root: null, rootMargin: '300px' }]);
});
