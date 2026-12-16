// Rollback only: served as /kinoteka/sw.js from the legacy-site branch.
// Devices that installed the React app get this worker as its update: it deletes
// the app's caches, unregisters itself and reloads open tabs onto the old site.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) await caches.delete(key);
      await self.registration.unregister();
      for (const client of await self.clients.matchAll({ type: 'window' })) {
        client.navigate(client.url);
      }
    })(),
  );
});
