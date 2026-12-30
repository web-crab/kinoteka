import { EmptyReel } from '../shared/ui/EmptyStage';
import { PAGE } from '../shared/ui/grid';
import { HomeLink, Nothing } from '../shared/ui/Nothing';
import { TabTitle } from '../shared/ui/TabTitle';

const NO_PAGE = 'Такой страницы нет';

/** Адрес, которого у сайта нет. */
export function NotFound() {
  return (
    <main className="page">
      <TabTitle name={NO_PAGE} />
      <div className={PAGE}>
        <Nothing text={NO_PAGE} picture={<EmptyReel />} underHeader>
          <HomeLink />
        </Nothing>
      </div>
    </main>
  );
}
