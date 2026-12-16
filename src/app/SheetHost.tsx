import { lazy, Suspense } from 'react';
import { Route, Switch, useLocation } from 'wouter';
import { TitlePage } from '../features/title/TitlePage';
import { NavRow } from '../shared/ui/NavRow';
import { Sheet } from '../shared/ui/Sheet';
import { isSheetPath, useSheetNav } from './nav';

const TagsPage = lazy(() => import('../features/tags/TagsPage'));
const SettingsPage = lazy(() => import('../features/settings/SettingsPage'));

function Stub(props: { title: string }) {
  return (
    <>
      <h2 id="sheet-title" className="m-0 font-display text-xl">
        {props.title}
      </h2>
      <NavRow />
    </>
  );
}

/** One sheet over the catalog; its page follows the address. */
export function SheetHost() {
  const [location] = useLocation();
  const nav = useSheetNav();
  return (
    <Sheet
      open={isSheetPath(location)}
      onClose={nav.close}
      resetKey={location}
      labelledBy="sheet-title"
    >
      <Suspense fallback={<p className="text-sm text-mute">Загружаю…</p>}>
        <Switch>
          <Route path="/movie/:id">
            {(params) => (
              <TitlePage
                key={`movie/${params.id}`}
                media="movie"
                id={Number(params.id)}
              />
            )}
          </Route>
          <Route path="/tv/:id">
            {(params) => (
              <TitlePage
                key={`tv/${params.id}`}
                media="tv"
                id={Number(params.id)}
              />
            )}
          </Route>
          <Route path="/person/:id">
            <Stub title="Человек" />
          </Route>
          <Route path="/tags">
            <TagsPage />
          </Route>
          <Route path="/settings">
            <SettingsPage />
          </Route>
        </Switch>
      </Suspense>
    </Sheet>
  );
}
