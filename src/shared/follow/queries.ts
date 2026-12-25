// follow.json на сайте: новости для «Ждётся», которые раз в день пишет задача в репозитории с
// данными. Забирается как память IMDb (`src/shared/memory/queries.ts`), только проверяется чаще.
import { queryOptions, useQuery } from '@tanstack/react-query';
import { useCfg, useServices } from '../../app/context';
import type { GithubClient } from '../github/client';
import type { MemoryDisk, SavedMemory } from '../memory/store';
import { useGithub } from '../sources';
import { readFollow, type FollowFile } from './job';

/** Как часто спрашивать у GitHub sha файла. */
const FRESH_COPY = 6 * 60 * 60 * 1000;

const parse = (saved: SavedMemory | undefined): FollowFile | null => {
  if (!saved) return null;
  try {
    return readFollow(JSON.parse(saved.text));
  } catch {
    return null;
  }
};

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
    queryFn: async (): Promise<FollowFile | null> => {
      if (!github) return null;
      const saved = await disk.read();
      if (saved && Date.now() - saved.checked < FRESH_COPY) return parse(saved);
      let answer;
      try {
        answer = await github.follow(saved?.sha);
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
    staleTime: FRESH_COPY,
  });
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
