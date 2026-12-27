import { useNavigate } from '@tanstack/react-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { useCfg, useServices } from '../../app/context';
import type { SealedBox } from '../../shared/crypto/seal';
import LoginSheet from './LoginSheet';

/**
 * С обоими ключами каталог загружается; без них открывается вход, если рядом с сайтом лежит
 * access.json, а если нет — настройки. Повторяется при каждой смене ключей.
 */
export function AuthGate() {
  const { backend, catalog } = useServices();
  const cfg = useCfg();
  const navigate = useNavigate();
  const [box, setBox] = useState<SealedBox | null>(null);
  const signedIn = cfg.tmdb !== '' && cfg.gh !== '';
  const keys = `${cfg.tmdb}\n${cfg.gh}\n${cfg.repo}`;

  const onSignedOut = useEffectEvent((found: SealedBox | null) => {
    if (found) setBox(found);
    else void navigate({ to: '/settings' });
  });

  useEffect(() => {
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

  if (signedIn || !box) return null;
  return <LoginSheet box={box} onDone={() => setBox(null)} />;
}
