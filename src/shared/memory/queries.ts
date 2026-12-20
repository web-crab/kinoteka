import { queryOptions, useQuery } from '@tanstack/react-query';
import { useCfg, useServices } from '../../app/context';
import type { Item, KindFilter } from '../domain/types';
import type { GithubClient } from '../github/client';
import { useGithub } from '../sources';
import { readMemory, type Memory } from './memory';
import type { MemoryDisk, SavedMemory } from './store';

const DAY = 24 * 60 * 60 * 1000;

const parse = (saved: SavedMemory | undefined): Memory | null => {
  if (!saved) return null;
  try {
    return readMemory(JSON.parse(saved.text));
  } catch {
    return null;
  }
};

/**
 * The memory: the copy on the device, and once a day GitHub is asked for the file's sha;
 * the file itself comes only when it changed, once a month. Without the network, the copy;
 * without the file in the data repo (the build has not run), none.
 */
export function memoryOptions(
  github: GithubClient | null,
  disk: MemoryDisk,
  repo: string,
) {
  return queryOptions({
    queryKey: ['memory', github ? repo : ''],
    queryFn: async (): Promise<Memory | null> => {
      if (!github) return null;
      const saved = await disk.read();
      if (saved && Date.now() - saved.checked < DAY) return parse(saved);
      let answer;
      try {
        answer = await github.imdb(saved?.sha);
      } catch {
        return parse(saved);
      }
      if (!answer) {
        await disk.drop();
        return null;
      }
      const next = {
        sha: answer.sha,
        checked: Date.now(),
        text: answer.text ?? saved?.text ?? '',
      };
      await disk.write(next);
      return parse(next);
    },
    staleTime: DAY,
    // A memory holds functions and a map of hundreds of thousands: never compared deep.
    structuralSharing: false,
  });
}

export interface MemoryState {
  memory: Memory | null;
  /** Read from the disk and checked, or there is nowhere to take it from: no more waiting. */
  settled: boolean;
}

/** IMDb's scores, the tops and the Oscars of the data repo's memory. */
export function useMemory(): MemoryState {
  const { memoryDisk } = useServices();
  const { repo } = useCfg();
  const github = useGithub();
  const result = useQuery(memoryOptions(github, memoryDisk, repo));
  return { memory: result.data ?? null, settled: !result.isPending };
}

export interface TopState {
  /** The titles at their places, the first at 0; empty while there is no memory. */
  items: readonly Item[];
  /** The memory is still being read. */
  pending: boolean;
  /** No memory: the monthly build has not run, or there is no GitHub token. */
  missing: boolean;
}

const NO_ITEMS: readonly Item[] = [];

/** How many titles each top holds; none while there is no memory. */
export function useTopCounts(): Record<KindFilter, number> | null {
  const { memory } = useMemory();
  if (!memory) return null;
  const { tops } = memory;
  return {
    all: tops.all.length,
    film: tops.film.length,
    series: tops.series.length,
    cartoon: tops.cartoon.length,
    animseries: tops.animseries.length,
  };
}

/** The 250 best of a type or of all, from the memory: no request of its own. */
export function useTopItems(kind: KindFilter): TopState {
  const { memory, settled } = useMemory();
  return {
    items: memory?.tops[kind] ?? NO_ITEMS,
    pending: !settled,
    missing: settled && !memory,
  };
}
