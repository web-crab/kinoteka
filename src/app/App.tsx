import {
  IsRestoringProvider,
  QueryClientProvider,
} from '@tanstack/react-query';
import { Outlet, RouterProvider, useRouter } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { AuthGate } from '../features/auth/AuthGate';
import { CatalogScreen } from '../features/catalog/CatalogScreen';
import { Header } from '../features/catalog/Header';
import { PersonPage } from '../features/person/PersonPage';
import { SimilarPage } from '../features/title/SimilarPage';
import { TitlePage } from '../features/title/TitlePage';
import { pathOf, renames, unfolds } from '../shared/domain/place';
import { ToastViewport } from '../shared/ui/ToastViewport';
import { ServicesProvider } from './context';
import { Kept } from './Kept';
import { Notices } from './Notices';
import { Screensaver } from './Screensaver';
import {
  useCatalogPage,
  usePersonOnPage,
  useSimilarOnPage,
  useTitleOnPage,
} from './pages';
import type { AppRouter } from './router';
import type { Services } from './services';
import { useAutoRefresh } from './useAutoRefresh';

/**
 * Колонка и страница адреса рядом с ней. Каталог, фильм, похожее и человек рисуются здесь, а не
 * маршрутом: последняя страница каждого вида, а у каталога три и у фильма две, спрятана, пока
 * открыта другая (`Kept`). Порознь, а не одной: «список → фильм → актёр → „Назад“ → „Назад“»
 * возвращается в тот же список. Настройки рисует их маршрут. Без ключей на месте всего этого —
 * вход (`AuthGate`).
 */
export function Shell() {
  useAutoRefresh();
  const catalog = useCatalogPage();
  const title = useTitleOnPage();
  const similar = useSimilarOnPage();
  const person = usePersonOnPage();
  const { history } = useRouter();
  // Со страницы ушли «Назад»: она в истории впереди, и вернуться в неё уже нечем.
  const gone = (page: { visit?: number }) =>
    (page.visit ?? 0) > history.location.state.__TSR_index;
  return (
    <>
      <AuthGate>
        <div className="lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
          <Header />
          <Kept
            now={catalog}
            max={3}
            pathOf={pathOf}
            moved={renames}
            still={unfolds}
          >
            {(page) => <CatalogScreen page={page} />}
          </Kept>
          {/* Место — открытие, а не фильм: тот же фильм, открытый заново, начинается с начала, а
              сосед по стрелке встаёт на место прежнего, на которое «Назад» уже не ведёт. */}
          <Kept
            now={title}
            max={2}
            gone={gone}
            pathOf={(page) => String(page.visit)}
            still={(a, b) => a.media === b.media && a.id === b.id}
          >
            {({ media, id, season }) => (
              <TitlePage
                key={`${media}/${id}`}
                media={media}
                id={id}
                season={season}
              />
            )}
          </Kept>
          <Kept
            now={similar}
            gone={gone}
            still={(a, b) =>
              a.media === b.media && a.id === b.id && a.visit === b.visit
            }
          >
            {(page) => (
              <SimilarPage
                key={`${page.media}/${page.id}/${page.visit}`}
                {...page}
              />
            )}
          </Kept>
          <Kept now={person} still={(a, b) => a.id === b.id}>
            {(person) => <PersonPage key={person.id} {...person} />}
          </Kept>
          <Outlet />
        </div>
      </AuthGate>
      <Notices />
      <ToastViewport />
      <Screensaver />
    </>
  );
}

export function App(props: { services: Services; router: AppRouter }) {
  const restoring = useRestoring(props.services.restored);
  return (
    <ServicesProvider services={props.services}>
      <QueryClientProvider client={props.services.queryClient}>
        <IsRestoringProvider value={restoring}>
          <RouterProvider router={props.router} />
        </IsRestoringProvider>
      </QueryClientProvider>
    </ServicesProvider>
  );
}

/**
 * Карточки копию кэша с диска не ждут, запросы ждут: это пауза самого TanStack, как у его
 * persister. Запрос, заданный раньше копии, пошёл бы в сеть за тем, что есть на диске; на
 * телевизоре копия приходит за пятую долю секунды.
 */
function useRestoring(restored: Promise<void> | null): boolean {
  const [restoring, setRestoring] = useState(restored !== null);
  useEffect(() => {
    let live = true;
    void restored?.then(() => {
      if (live) setRestoring(false);
    });
    return () => {
      live = false;
    };
  }, [restored]);
  return restoring;
}
