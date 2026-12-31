// follow.json на сайте: новости для «Ждётся», которые раз в день пишет задача в репозитории с
// данными. Забирается как память IMDb (`src/shared/memory/queries.ts`), только проверяется чаще.
import { queryOptions, useQuery } from '@tanstack/react-query';
import { useCfg, useServices } from '../../app/context';
import type { GithubClient } from '../github/client';
import {
  readThrough,
  type FileDisk,
  type Read,
  type SavedText,
} from '../memory/store';
import { useGithub } from '../sources';
import { readFollow, type FollowFile } from './job';

/** Как часто спрашивать у GitHub sha файла. */
const FRESH_COPY = 6 * 60 * 60 * 1000;

/** Через сколько спросить снова, если GitHub не ответил. */
const RETRY = 5 * 60 * 1000;

/** Токена нет: спрашивать некого. */
const NOTHING: Read<FollowFile> = { value: null, confirmed: true };

/**
 * Копия на устройстве; не чаще раза в шесть часов у GitHub спрашивается sha, а сам файл приходит,
 * только когда изменился. С файлом другой версии — ничего. GitHub не ответил: есть копия — она, но
 * ненадолго; нет — ошибка, чтобы запрос повторился.
 */
export function followOptions(
  github: GithubClient | null,
  disk: FileDisk<SavedText>,
  repo: string,
) {
  return queryOptions({
    queryKey: ['follow', github ? repo : ''],
    queryFn: () =>
      github
        ? readThrough(
            disk,
            FRESH_COPY,
            (known) => github.follow(known),
            readFollow,
          )
        : NOTHING,
    staleTime: ({ state }) =>
      state.data?.confirmed === false ? RETRY : FRESH_COPY,
    // Файл меняется каждый день, а вкладка на телевизоре живёт неделями.
    refetchOnWindowFocus: true,
    select: ({ value }) => value,
  });
}

export interface FollowState {
  file: FollowFile | null;
  /** Прочитан с диска и проверен, или взять его неоткуда: ждать больше нечего. */
  settled: boolean;
}

function useFollowQuery() {
  const { followDisk } = useServices();
  const { repo } = useCfg();
  return useQuery(followOptions(useGithub(), followDisk, repo));
}

export function useFollowFile(): FollowState {
  const { data, isFetched } = useFollowQuery();
  // Не `isPending`: после сбоя повтор начинал бы ожидание заново, и карусель пропадала бы.
  return { file: data ?? null, settled: isFetched };
}

/** Файла нет, потому что GitHub не ответил: что показать вместо «Ждётся»; null — не тот случай. */
export function useFollowTrouble(): { busy: boolean; retry(): void } | null {
  const answer = useFollowQuery();
  if (answer.data !== undefined || !answer.isFetched) return null;
  const { isFetching, refetch } = answer;
  return { busy: isFetching, retry: () => void refetch() };
}
