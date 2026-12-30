import type { ReactNode } from 'react';
import { isMissing, type Trouble } from '../trouble';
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
  /** Название вкладки, когда ответ не пришёл. */
  name: string;
  picture: ReactNode;
  onRetry(): void;
}) {
  const missing = isMissing(props.trouble);
  return (
    <>
      <TabTitle name={missing ? props.missing : props.name} />
      <div className={PAGE}>
        {!missing && <HomeButton className="absolute top-3" />}
        <WindowTrouble
          trouble={props.trouble}
          missing={props.missing}
          picture={props.picture}
          onRetry={props.onRetry}
        />
      </div>
    </>
  );
}
