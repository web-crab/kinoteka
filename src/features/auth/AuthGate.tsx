import { useMatches } from '@tanstack/react-router';
import { useLayoutEffect, useState, type ReactNode } from 'react';
import { useCfg, useServices } from '../../app/context';
import { hideLoader, showLoader, showLogin } from '../../app/loader';
import type { SealedBox } from '../../shared/crypto/seal';
import { hasKeys } from '../../shared/keys';
import { LateLogin } from './LateLogin';
import { LoginPage } from './LoginPage';

/**
 * Страницы сайта или вход. Без обоих ключей на любом адресе, кроме настроек, стоит вход; адрес не
 * меняется, и после пароля открывается то, куда шли. Файл входа (access.json) не пришёл — просьба
 * повторить: рядом с сайтом он лежит всегда, без него сборка падает.
 */
export function AuthGate(props: { children: ReactNode }) {
  const services = useServices();
  const { backend } = services;
  const cfg = useCfg();
  const atSettings = useMatches({
    select: (matches) => matches.at(-1)?.routeId === '/settings',
  });
  // undefined — ещё не ответил; 'late' — ответа не дождались, 'again' — спрашиваем снова.
  const [box, setBox] = useState<SealedBox | 'late' | 'again'>();
  const signedIn = hasKeys(cfg);

  // Вошли — прежний файл забыт: к выходу рядом с сайтом может лежать новый, с другим паролем.
  if (signedIn && box !== undefined) setBox(undefined);

  const waiting = box === undefined || box === 'again';
  useLayoutEffect(() => {
    if (signedIn || !waiting) return;
    let live = true;
    void backend.accessBox().then(
      (found) => {
        if (live) setBox(found);
      },
      () => {
        if (live) setBox('late');
      },
    );
    return () => {
      live = false;
    };
  }, [signedIn, waiting, backend]);

  const show = signedIn || atSettings ? 'page' : box ? 'login' : 'wait';
  // До отрисовки: снова показанный логотип не должен отстать от страницы, которую закрыл.
  useLayoutEffect(() => {
    if (show === 'page') void hideLoader(services);
    else if (show === 'login') void showLogin();
    else showLoader();
  }, [show, services]);

  if (show === 'page') return props.children;
  if (box === 'late' || box === 'again') {
    return <LateLogin busy={box === 'again'} onRetry={() => setBox('again')} />;
  }
  return box ? <LoginPage box={box} /> : null;
}
