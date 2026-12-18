import { lazy, Suspense, useEffect, useEffectEvent, useState } from 'react';
import { useCfg, useServices } from '../../app/context';
import { useOpen } from '../../app/overlay';
import type { SealedBox } from '../../shared/crypto/seal';

const LoginSheet = lazy(() => import('./LoginSheet'));

/**
 * With both keys the catalog is pulled; without them the login opens when
 * access.json is next to the site, the settings otherwise. Runs again on
 * every change of the keys.
 */
export function AuthGate() {
  const { backend, catalog } = useServices();
  const cfg = useCfg();
  const open = useOpen();
  const [box, setBox] = useState<SealedBox | null>(null);
  const signedIn = cfg.tmdb !== '' && cfg.gh !== '';
  const keys = `${cfg.tmdb}\n${cfg.gh}\n${cfg.repo}`;

  const onSignedOut = useEffectEvent((found: SealedBox | null) => {
    if (found) setBox(found);
    else open({ to: '/settings' });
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
  return (
    <Suspense fallback={null}>
      <LoginSheet box={box} onDone={() => setBox(null)} />
    </Suspense>
  );
}
