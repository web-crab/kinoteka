import { queryOptions, useQuery } from '@tanstack/react-query';
import { useCfg, useServices } from '../../app/context';
import type { GithubClient } from '../github/client';
import { useGithub } from '../sources';
import { readMemory, type Memory } from './memory';
import { readThrough, type MemoryDisk } from './store';

const DAY = 24 * 60 * 60 * 1000;

/**
 * Память: копия на устройстве, и раз в день у GitHub спрашивают sha файла; сам файл приходит,
 * только когда изменился, раз в месяц. Нет сети — копия; нет файла в репозитории с данными
 * (сборки ещё не было) — памяти нет.
 */
export function memoryOptions(
  github: GithubClient | null,
  disk: MemoryDisk,
  repo: string,
) {
  return queryOptions({
    queryKey: ['memory', github ? repo : ''],
    queryFn: async (): Promise<Memory | null> =>
      github
        ? readThrough(
            disk,
            DAY,
            (known) => github.imdb(known),
            readMemory,
          ).then(
            (read) => read.value,
            () => null,
          )
        : null,
    staleTime: DAY,
    // В памяти функции и карта на сотни тысяч записей: вглубь её не сравнивают.
    structuralSharing: false,
  });
}

export interface MemoryState {
  memory: Memory | null;
  /** Прочитана с диска и проверена, или взять её неоткуда: ждать больше нечего. */
  settled: boolean;
}

/** Оценки IMDb, топы и награды из памяти в репозитории с данными. */
export function useMemory(): MemoryState {
  const { memoryDisk } = useServices();
  const { repo } = useCfg();
  const github = useGithub();
  const result = useQuery(memoryOptions(github, memoryDisk, repo));
  return { memory: result.data ?? null, settled: !result.isPending };
}
