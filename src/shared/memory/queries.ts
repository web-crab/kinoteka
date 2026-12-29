import { queryOptions, useQuery } from '@tanstack/react-query';
import { useCfg, useServices } from '../../app/context';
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
