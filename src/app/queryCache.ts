import {
  dehydrate,
  hydrate,
  type DehydratedState,
  type Query,
  type QueryClient,
} from '@tanstack/react-query';
import { del, get, set } from 'idb-keyval';
import { idle } from '../shared/lib/idle';

const MONTH = 30 * 24 * 60 * 60 * 1000;
/**
 * Растёт, когда меняется то, что возвращает маппер, поля или значения: копию, записанную прежним кодом, тогда не читают. Забыли поднять — старая копия
 * до месяца показывает старое или ломает экран; за этим следит тест.
 * 5: в окне — кадры.
 * 6: оценок TMDB нет: ни у карточки, ни у окна, ни у записи списка; топов TMDB нет.
 * 7: в карточке — только сведения TMDB, ответ OMDb — отдельный запрос; работы человека —
 *    без популярности TMDB.
 * 8: ответ OMDb — без номера и оценки IMDb: они в памяти.
 * 9: карточек нет: что они показывают, даёт память; работы человека — простые записи.
 * 10: в окне от TMDB только страны и длина серии: годы, длительность и жанры — у карточки,
 *     из памяти.
 * 11: записи без описания, его нигде не видно; у награды — её текст, ответ OMDb — только
 *     награда, категория Wikidata — уже как на экране.
 * 12: в окне — описание, трейлер и сезон идущего сериала с датами серий.
 * 13: в окне человека — все фото и ссылки наружу.
 * 19: награда без своего текста.
 * 20: у создателей в окне — роли, сценаристы сериала — из его сезона; вкладки человека —
 *     по работам.
 * 21: в окне сериала — его сезоны, создатели и режиссёры отдельно.
 * 22: у людей — пол: по нему заглушка вместо фото.
 * 23: ответов OMDb нет: «Эмми» — в памяти.
 * 24: длина серии — «по 45 мин».
 * 25: ответов Wikidata нет: награды людей — в памяти.
 * 26: «Похожие» — только из рекомендаций TMDB.
 * 27: в окне — постеры.
 * 28: у «Похожих» — кадр, описание и сколько страниц всего.
 * 29: в окне — даты записи для «что дальше»; премьера фильма без проката — отдельная дата.
 * 30: у человека нет номера IMDb: награды лежат по номеру TMDB.
 * 31: в окне нет списка постеров.
 * 32: у человека — работы, где он мелькнул; архивных кадров среди ролей нет; имя
 *     латиницей — известное, а не паспортное.
 * 33: нет описания по-русски — стоит английское.
 * 34: у «Похожих» нет описания.
 * 35: у человека — главная профессия словом, если вкладки с её именем нет.
 * 36: у «Всех частей» — день премьеры, а в ролях нет скобок вроде «(voice)».
 * 38: «Все работы» — у всех, кому для главной профессии нет вкладки; 37 не было.
 * 39: у человека — серии там, где он, возможно, мелькнул; `minor` — только документальное.
 * 40: у окна одна страна, происхождения.
 */
export const VERSION = 40;
/** Из окон (фильмов, людей) диск хранит открытые последними. */
const WINDOWS = 20;
/** Правка сохраняется через секунду после неё. */
const DELAY = 1000;

/** Где лежит копия: IndexedDB через idb-keyval; в тестах — подмена. */
export interface DiskStore {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
}

const indexedDb: DiskStore = { get, set, del };

interface Saved {
  version: number;
  state: DehydratedState;
  /** Окна, открытые последними, новое в конце: их queryHash. */
  opened: string[];
}

const isWindow = (key: readonly unknown[]) =>
  key[0] === 'tmdb' && (key[1] === 'title' || key[1] === 'person');

// Что хранится: окна. Поиск меняется с каждой
// буквой и остаётся в памяти, как и любой новый вид запроса, пока его не назовут здесь. У
// памяти IMDb своё место на диске (src/shared/memory/store.ts).
const young = (updatedAt: number) => Date.now() - updatedAt < MONTH;

/**
 * Что хранит диск: окна, открытые последними, не старше месяца.
 * Окно, загруженное только заранее, по наведению или фокусу, остаётся в памяти. Упавший
 * повторный запрос (нет сети) держит последний ответ: его и храним.
 */
export const keepOnDisk = (query: Query, opened: readonly string[]): boolean =>
  isWindow(query.queryKey) &&
  opened.includes(query.queryHash) &&
  query.state.data !== undefined &&
  young(query.state.dataUpdatedAt);

/**
 * Кэш, каким его хранит диск. Упавший повторный запрос уходит последним ответом, без
 * ошибки: прочитанный обратно, он показывает этот ответ и спрашивается снова (остаётся
 * устаревшим).
 */
export function forDisk(
  client: QueryClient,
  opened: readonly string[],
): DehydratedState {
  const state = dehydrate(client, {
    shouldDehydrateQuery: (query) => keepOnDisk(query, opened),
  });
  return {
    ...state,
    queries: state.queries.map((q) => ({
      ...q,
      state: {
        ...q.state,
        status: 'success',
        error: null,
        fetchFailureReason: null,
      },
    })),
  };
}

/**
 * Кэш запросов на диске, под `${prefix}cache`. `restore` читает его до первого запроса
 * (services.restored), и окна берутся из него; дальше правка сохраняется через
 * секунду, когда браузер свободен: не посреди наведения или отрисовки. Когда страница уходит
 * в фон (другая вкладка, телефон заблокирован), всё, что ждёт, пишется сразу.
 */
export function diskCache(
  client: QueryClient,
  prefix: string,
  store: DiskStore = indexedDb,
) {
  const key = `${prefix}cache`;
  let opened: string[] = [];
  let pending = false;
  const save = () => {
    if (!pending) return;
    pending = false;
    const saved: Saved = {
      version: VERSION,
      state: forDisk(client, opened),
      opened,
    };
    store.set(key, saved).catch(() => {});
  };
  return {
    async restore(): Promise<void> {
      try {
        const saved = (await store.get(key)) as Saved | undefined;
        if (saved?.version === VERSION) {
          opened = saved.opened;
          const queries = saved.state.queries.filter((q) =>
            young(q.state.dataUpdatedAt),
          );
          hydrate(client, { ...saved.state, queries });
        }
      } catch {
        // Нет IndexedDB (приватное окно): кэш начинается пустым.
      }
      client.getQueryCache().subscribe((event) => {
        const { query } = event;
        if (event.type === 'observerAdded' && isWindow(query.queryKey)) {
          // Окно открылось: оно новейшее из хранимых, даже если ничего не загружалось
          // (данные пришли по наведению или с диска).
          if (opened.at(-1) === query.queryHash) return;
          opened = [
            ...opened.filter((hash) => hash !== query.queryHash),
            query.queryHash,
          ].slice(-WINDOWS);
        } else if (
          event.type !== 'removed' &&
          !(event.type === 'updated' && event.action.type === 'success')
        ) {
          return;
        }
        if (pending || !keepOnDisk(query, opened)) return;
        pending = true;
        setTimeout(() => idle(save), DELAY);
      });
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') save();
      });
    },
    async clear(): Promise<void> {
      client.clear();
      opened = [];
      try {
        await store.del(key);
      } catch {
        // IndexedDB недоступна: ничего и не сохранялось.
      }
    },
  };
}
