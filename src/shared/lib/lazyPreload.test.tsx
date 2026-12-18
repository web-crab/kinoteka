import { render, screen } from '@testing-library/react';
import { type ComponentType, Suspense } from 'react';
import { expect, it, vi } from 'vitest';
import { lazyPreload } from './lazyPreload';

const Loaded = (props: { who: string }) => <p>{props.who} loaded</p>;

const show = (Lazy: ComponentType<{ who: string }>) =>
  render(
    <Suspense fallback={<p>wait</p>}>
      <Lazy who="it" />
    </Suspense>,
  );

it('not loaded yet: the fallback, then the component', async () => {
  let done!: (c: typeof Loaded) => void;
  const { Lazy } = lazyPreload(
    () => new Promise<typeof Loaded>((resolve) => (done = resolve)),
  );
  show(Lazy);
  expect(screen.getByText('wait')).toBeVisible();
  done(Loaded);
  expect(await screen.findByText('it loaded')).toBeVisible();
});

it('preloaded: the component at once, no fallback', async () => {
  const { Lazy, preload } = lazyPreload(async () => Loaded);
  await preload();
  show(Lazy);
  expect(screen.getByText('it loaded')).toBeVisible();
  expect(screen.queryByText('wait')).toBeNull();
});

it('the code is fetched once', async () => {
  const load = vi.fn(async () => Loaded);
  const { Lazy, preload } = lazyPreload(load);
  await Promise.all([preload(), preload()]);
  show(Lazy);
  expect(load).toHaveBeenCalledTimes(1);
});
