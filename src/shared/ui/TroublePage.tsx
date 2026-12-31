import type { ReactNode } from 'react';
import { isMissing } from '../trouble';
import { PAGE } from './grid';
import { HomeButton } from './HomeButton';
import { TabTitle } from './TabTitle';
import { WindowTrouble } from './WindowTitle';

/**
 * Вместо всего на странице фильма или человека (внутри её `main`): открыли по ссылке, и показать
 * без ответа TMDB нечего.
 */
export function TroublePage(props: {
  trouble: Error;
  /** Заголовок, когда такого номера нет; он же название вкладки. */
  missing: string;
  /** Заголовок, когда ответ не пришёл. */
  late: string;
  picture: ReactNode;
  onRetry(): void;
}) {
  const missing = isMissing(props.trouble);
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
          onRetry={props.onRetry}
        />
      </div>
    </>
  );
}
