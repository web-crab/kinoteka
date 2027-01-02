import {
  IsRestoringProvider,
  QueryClientProvider,
} from '@tanstack/react-query';
import { Outlet, RouterProvider } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { AuthGate } from '../features/auth/AuthGate';
import { CatalogScreen } from '../features/catalog/CatalogScreen';
import { Header } from '../features/catalog/Header';
import { PersonPage } from '../features/person/PersonPage';
import { SimilarPage } from '../features/title/SimilarPage';
import { pathOf, renames, unfolds } from '../shared/domain/place';
import { hasKeys } from '../shared/keys';
import { useStore } from '../shared/store/store';
import { ToastViewport } from '../shared/ui/ToastViewport';
import { ServicesProvider } from './context';
import { Kept } from './Kept';
import { Notices } from './Notices';
import { Screensaver } from './Screensaver';
import { SkipToPage } from './SkipToPage';
import { useCatalogPage, usePersonOnPage, useSimilarOnPage } from './pages';
import type { AppRouter } from './router';
import type { Services } from './services';
import { useAutoRefresh } from './useAutoRefresh';

/**
 * Колонка и страница адреса рядом с ней. Каталог, похожее и человек рисуются здесь, а не
 * маршрутом: последняя страница каждого вида, а у каталога три, спрятана, пока открыта другая
 * (`Kept`). Порознь, а не одной: «список → фильм → актёр → „Назад“ → „Назад“» возвращается в
 * тот же список. Фильм и настройки рисует их маршрут. Без ключей на месте всего этого — вход
 * (`AuthGate`).
 */
export function Shell() {
  useAutoRefresh();
  const catalog = useCatalogPage();
  const similar = useSimilarOnPage();
  const person = usePersonOnPage();
  return (
    <>
      <AuthGate>
        <SkipToPage />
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
          <Kept
            now={similar}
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
  // До входа запросы стоят, как и до копии с диска: настройки и заставка на экране, а спрашивать нечем.
  const signedIn = hasKeys(useStore(props.services.config));
  return (
    <ServicesProvider services={props.services}>
      <QueryClientProvider client={props.services.queryClient}>
        <IsRestoringProvider value={restoring || !signedIn}>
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
