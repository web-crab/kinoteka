import { useMatches, useNavigate } from '@tanstack/react-router';
import {
  useEffectEvent,
  useLayoutEffect,
  useState,
  type ReactNode,
} from 'react';
import { useCfg, useServices } from '../../app/context';
import { hideLoader, showLoader, showLogin } from '../../app/loader';
import type { SealedBox } from '../../shared/crypto/seal';
import { LoginPage } from './LoginPage';

/**
 * Страницы сайта или вход. Без ключей на любом адресе, кроме настроек, стоит вход, если рядом
 * с сайтом лежит access.json; адрес не меняется, и после пароля открывается то, куда шли. Файла
 * нет — настройки: ключи вводят там. С одним из двух ключей сайт открыт: чего не хватает,
 * говорят сами страницы. Каталог загружается с каждой сменой ключей.
 */
export function AuthGate(props: { children: ReactNode }) {
  const services = useServices();
  const { backend, catalog } = services;
  const cfg = useCfg();
  const navigate = useNavigate();
  const atSettings = useMatches({
    select: (matches) => matches.at(-1)?.routeId === '/settings',
  });
  // undefined — ещё не ответил; null — файла нет.
  const [box, setBox] = useState<SealedBox | null>();
  const signedIn = cfg.tmdb !== '' || cfg.gh !== '';
  const keys = `${cfg.tmdb}\n${cfg.gh}\n${cfg.repo}`;

  const onSignedOut = useEffectEvent((found: SealedBox | null) => {
    setBox(found);
    if (!found) void navigate({ to: '/settings' });
  });

  // Раньше эффекта ниже: загрузка ждёт каталог, который уже запрошен.
  useLayoutEffect(() => {
    if (signedIn) {
      void catalog.refresh();
      return;
    }
    let live = true;
    void backend.accessBox().then((found) => {
      if (live) onSignedOut(found);
    });
    return () => {
      live = false;
    };
  }, [signedIn, keys, backend, catalog]);

  const show =
    signedIn || atSettings || box === null ? 'page' : box ? 'login' : 'wait';
  // До отрисовки: снова показанный логотип не должен отстать от страницы, которую закрыл.
  useLayoutEffect(() => {
    if (show === 'page') void hideLoader(services);
    else if (show === 'login') void showLogin();
    else showLoader();
  }, [show, services]);

  if (show === 'page') return props.children;
  return box ? <LoginPage box={box} /> : null;
}
