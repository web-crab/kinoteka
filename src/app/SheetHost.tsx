import { lazy, Suspense } from 'react';
import { Route, Switch, useLocation } from 'wouter';
import { Sheet } from '../shared/ui/Sheet';
import { isSheetPath, isWindowPath, useSheetNav } from './nav';

const TagsPage = lazy(() => import('../features/tags/TagsPage'));
const SettingsPage = lazy(() => import('../features/settings/SettingsPage'));

/** The tags and the settings: a modal sheet over the catalog or over the window. */
export function SheetHost() {
  const [location] = useLocation();
  const nav = useSheetNav();
  return (
    <Sheet
      open={isSheetPath(location) && !isWindowPath(location)}
      // Over a window, closing the sheet goes back to the window, not to the catalog.
      onClose={() => (nav.depth > 1 ? nav.back() : void nav.close())}
      resetKey={location}
      labelledBy="sheet-title"
    >
      <Suspense fallback={<p className="text-sm text-mauve-400">Загружаю…</p>}>
        <Switch>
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
