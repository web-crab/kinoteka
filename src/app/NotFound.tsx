import { Link } from '@tanstack/react-router';
import { buttonClass } from '../shared/ui/buttonClass';
import { EmptyState } from '../shared/ui/EmptyState';
import { PAGE } from '../shared/ui/grid';
import { TabTitle } from '../shared/ui/TabTitle';

/** Адрес, которого у сайта нет, или фильм и человек (`name`), которых нет у TMDB. */
export function NotFound(props: { name?: string }) {
  const name = props.name ?? 'Такой страницы нет';
  return (
    <main className={PAGE}>
      <TabTitle name={name} />
      <EmptyState
        title={name}
        action={
          <Link to="/" className={buttonClass('ghost')}>
            На главную
          </Link>
        }
      >
        Проверьте адрес или начните с главной
      </EmptyState>
    </main>
  );
}
