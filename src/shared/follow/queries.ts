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

/** Через сколько спросить снова, если GitHub не ответил. */
const RETRY = 5 * 60 * 1000;

/** Копии, которые GitHub не подтвердил: они свежи только `RETRY`. */
const unchecked = new WeakSet<FollowFile>();

/**
 * Копия на устройстве; не чаще раза в шесть часов у GitHub спрашивается sha, а сам файл приходит,
 * только когда изменился. Без файла в репозитории (задача ещё не поставлена) или с файлом другой
 * версии — ничего. GitHub не ответил: есть копия — она, но ненадолго; нет — ошибка, чтобы запрос
 * повторился, а не считался шесть часов ответом «файла нет».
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
      let failure: { error: unknown } | undefined;
      const file = await readThrough(
        disk,
        FRESH_COPY,
        async (known) => {
          try {
            return await github.follow(known);
          } catch (error) {
            failure = { error };
            throw error;
          }
        },
        readFollow,
      );
      if (!failure) return file;
      if (!file) throw failure.error;
      unchecked.add(file);
      return file;
    },
    staleTime: ({ state }) =>
      state.data && unchecked.has(state.data) ? RETRY : FRESH_COPY,
    // Иначе неподтверждённая копия, равная прежней, осталась бы прежним объектом — без пометки.
    structuralSharing: false,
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
