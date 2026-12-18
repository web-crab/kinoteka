import { skipToken } from '@tanstack/react-query';
import { expect, it } from 'vitest';
import type { WikidataClient } from './client';
import { awardsOptions } from './queries';

const wd: WikidataClient = {
  awards: async () => ({ results: { bindings: [] } }),
};

it('awards are keyed by the IMDb id and wait without one', () => {
  expect(awardsOptions(wd, 'tt0133093').queryKey).toEqual([
    'wikidata',
    'awards',
    'tt0133093',
  ]);
  expect(awardsOptions(wd, null).queryFn).toBe(skipToken);
  expect(awardsOptions(null, 'tt0133093').queryFn).toBe(skipToken);
});

it('the cache time fits a timer: a longer one would fire at once', () => {
  const { gcTime } = awardsOptions(wd, 'tt0133093');
  expect(gcTime ?? 0).toBeLessThanOrEqual(2 ** 31 - 1);
});
