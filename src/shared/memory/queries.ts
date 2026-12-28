import { queryOptions, useQuery } from '@tanstack/react-query';
import { useCfg, useServices } from '../../app/context';
import type { KindFilter } from '../domain/types';
import type { GithubClient } from '../github/client';
import { useGithub } from '../sources';
import { idle } from '../lib/idle';
import {
  openMemory,
  packMemory,
  type DeviceMemory,
  type Memory,
} from './memory';
import type { MemoryDisk, SavedMemory } from './store';

const DAY = 24 * 60 * 60 * 1000;

/** Спрашивает GitHub о файле и кладёт пришедший на устройство; null — файла нет или он не читается. */
async function fetchMemory(
  github: GithubClient,
  disk: MemoryDisk,
  saved: SavedMemory | undefined,
): Promise<DeviceMemory | null> {
  const answer = await github.imdb(saved?.sha);
  if (!answer) {
    await disk.drop();
    return null;
  }
  const { sha, text } = answer;
  const memory = text === null ? saved?.memory : packMemory(parse(text));
  if (!memory) return null;
  // Запись держит страницу десятки миллисекунд, а первый экран ждёт саму память, не копию.
  idle(() => void disk.write({ sha, checked: Date.now(), memory }));
  return memory;
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * Память: копия на устройстве сразу, без ожидания сети. Раз в день у GitHub спрашивается sha
 * файла, уже за ней; сам файл приходит, только когда сменился, раз в месяц, и виден со
 * следующего чтения. Первый раз, без копии, ждём файл; нет сети или файла (сборка ещё не
 * запускалась) — памяти нет.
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
      if (saved) {
        if (Date.now() - saved.checked >= DAY) {
          idle(() => void fetchMemory(github, disk, saved).catch(() => {}));
        }
        return openMemory(saved.memory);
      }
      const memory = await fetchMemory(github, disk, undefined).catch(
        () => null,
      );
      return memory && openMemory(memory);
    },
    staleTime: DAY,
    // В памяти функции и таблицы на двести тысяч строк: вглубь их не сравнивают.
    structuralSharing: false,
  });
}

export interface MemoryState {
  memory: Memory | null;
  /** Прочитана, или взять её негде: ждать больше нечего. */
  settled: boolean;
}

/** Оценки IMDb, топы и премии из памяти в репозитории с данными. */
export function useMemory(): MemoryState {
  const { memoryDisk } = useServices();
  const { repo } = useCfg();
  const github = useGithub();
  const result = useQuery(memoryOptions(github, memoryDisk, repo));
  return { memory: result.data ?? null, settled: !result.isPending };
}

/** Сколько записей в каждом топе; null — памяти нет. */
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
