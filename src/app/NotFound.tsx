import { EmptyReel, EmptyScene, HomeLink } from '../shared/ui/EmptyScene';
import { PAGE } from '../shared/ui/grid';
import { TabTitle } from '../shared/ui/TabTitle';

const NO_PAGE = 'Такой страницы нет';

/** Адрес, которого у сайта нет. */
export function NotFound() {
  return (
    <main className={PAGE}>
      <TabTitle name={NO_PAGE} />
      <EmptyScene
        // На телефоне сверху шапка, снизу полоса списков: высота экрана без них.
        full="min-h-[65dvh] lg:min-h-dvh"
        picture={<EmptyReel />}
        title={NO_PAGE}
      >
        <HomeLink />
      </EmptyScene>
    </main>
  );
}
