import { act, render } from '@testing-library/react';
import { useRef } from 'react';
import { expect, it, onTestFinished, vi } from 'vitest';
import { useSeen } from './useSeen';

function Card() {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useSeen(ref);
  return <span ref={ref}>{seen ? 'seen' : 'not yet'}</span>;
}

const spies: { fire(el: Element): void; watched: Set<Element> }[] = [];

function watch() {
  const options: (IntersectionObserverInit | undefined)[] = [];
  spies.length = 0;
  class Spy {
    watched = new Set<Element>();
    constructor(
      private callback: IntersectionObserverCallback,
      init?: IntersectionObserverInit,
    ) {
      options.push(init);
      spies.push(this);
    }
    fire(el: Element) {
      this.callback(
        [
          {
            target: el,
            isIntersecting: true,
          } as unknown as IntersectionObserverEntry,
        ],
        this as unknown as IntersectionObserver,
      );
    }
    observe(el: Element) {
      this.watched.add(el);
    }
    unobserve(el: Element) {
      this.watched.delete(el);
    }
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

it('one observer for all the cards of a page; a card seen is let go', () => {
  const options = watch();
  const { container } = render(
    <section className="window">
      <Card />
      <Card />
      <Card />
    </section>,
  );
  expect(options).toHaveLength(1);
  const spy = spies[0]!;
  expect(spy.watched.size).toBe(3);
  const first = container.querySelector('span')!;
  act(() => spy.fire(first));
  expect(first).toHaveTextContent('seen');
  expect(spy.watched.has(first)).toBe(false);
  expect(spy.watched.size).toBe(2);
});
