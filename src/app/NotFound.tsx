import { EmptyState } from '../shared/ui/EmptyState';
import { PAGE } from '../shared/ui/grid';
import { TabTitle } from '../shared/ui/TabTitle';

/** Адрес, которого у сайта нет. */
export function NotFound() {
  return (
    <main className={PAGE}>
      <TabTitle name="Такой страницы нет" />
      <EmptyState title="Такой страницы нет">
        Проверьте адрес или начните с главной
      </EmptyState>
    </main>
  );
}
