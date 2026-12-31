import type { ReactNode } from 'react';
import type { Trouble } from '../trouble';
import { PAGE } from './grid';
import { HomeButton } from './HomeButton';
import { TabTitle } from './TabTitle';
import { WindowTrouble } from './WindowTitle';

/**
 * Вместо всего на странице фильма или человека (внутри её `main`): открыли по ссылке, и показать
 * без ответа TMDB нечего.
 */
export function TroublePage(props: {
  trouble: Trouble;
  /** Заголовок, когда такого номера нет; он же название вкладки. */
  missing: string;
  /** Заголовок, когда ответ не пришёл. */
  late: string;
  picture: ReactNode;
}) {
  const { missing } = props.trouble;
  return (
    <>
      {missing && <TabTitle name={props.missing} />}
      <div className={PAGE}>
        {!missing && <HomeButton className="absolute top-3" />}
        <WindowTrouble
          trouble={props.trouble}
          missing={props.missing}
          late={props.late}
          picture={props.picture}
        />
      </div>
    </>
  );
}
