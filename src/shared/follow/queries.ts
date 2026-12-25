// follow.json на сайте: новости для «Ждётся», которые раз в день пишет задача в репозитории с
// данными. Забирается как память IMDb (`src/shared/memory/queries.ts`), только проверяется чаще.
import {
  queryOptions,
  useQuery,
  type QueryClient,
} from '@tanstack/react-query';
import { useCfg, useServices } from '../../app/context';
import type { GithubClient } from '../github/client';
import { readThrough, type MemoryDisk } from '../memory/store';
import { useGithub } from '../sources';
import { readFollow, type FollowFile } from './job';

/** Как часто спрашивать у GitHub sha файла. */
const FRESH_COPY = 6 * 60 * 60 * 1000;

/**
 * Копия на устройстве; не чаще раза в шесть часов у GitHub спрашивается sha, а сам файл приходит,
 * только когда изменился. Без сети — копия; без файла в репозитории (задача ещё не поставлена)
 * или с файлом другой версии — ничего.
 */
export function followOptions(
  github: GithubClient | null,
  disk: MemoryDisk,
  repo: string,
) {
  return queryOptions({
    queryKey: ['follow', github ? repo : ''],
    queryFn: async (): Promise<FollowFile | null> =>
      github
        ? readThrough(
            disk,
            FRESH_COPY,
            (known) => github.follow(known),
            readFollow,
          )
        : null,
    staleTime: FRESH_COPY,
  });
}

/**
 * Спросить файл сейчас, не дожидаясь шести часов: копия на устройстве остаётся (sha и текст),
 * но считается непроверенной.
 */
export async function refreshFollow(
  client: QueryClient,
  disk: MemoryDisk,
): Promise<void> {
  const saved = await disk.read();
  if (saved) await disk.write({ ...saved, checked: 0 });
  await client.invalidateQueries({ queryKey: ['follow'] });
}

export interface FollowState {
  file: FollowFile | null;
  /** Прочитан с диска и проверен, или взять его неоткуда: ждать больше нечего. */
  settled: boolean;
}

export function useFollowFile(): FollowState {
  const { followDisk } = useServices();
  const { repo } = useCfg();
  const github = useGithub();
  const result = useQuery(followOptions(github, followDisk, repo));
  return { file: result.data ?? null, settled: !result.isPending };
}
