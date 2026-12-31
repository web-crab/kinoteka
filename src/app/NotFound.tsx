import {
  EmptyReel,
  EmptyScene,
  HomeLink,
  WHOLE,
} from '../shared/ui/EmptyScene';
import { PAGE } from '../shared/ui/grid';
import { TabTitle } from '../shared/ui/TabTitle';

const NO_PAGE = 'Тут ничего нет';

/** Адрес, которого у сайта нет. */
export function NotFound() {
  return (
    <main className={PAGE}>
      <TabTitle name={NO_PAGE} />
      <EmptyScene full={WHOLE} picture={<EmptyReel />} title={NO_PAGE}>
        <HomeLink />
      </EmptyScene>
    </main>
  );
}
