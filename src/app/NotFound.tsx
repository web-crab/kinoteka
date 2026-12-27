import { EmptyState } from '../shared/ui/EmptyState';
import { PAGE } from '../shared/ui/grid';

/** Адрес, которого у сайта нет. */
export function NotFound() {
  return (
    <main className={PAGE}>
      <EmptyState title="Такой страницы нет">
        Проверьте адрес или начните с главной
      </EmptyState>
    </main>
  );
}
