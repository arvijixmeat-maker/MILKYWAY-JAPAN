/*
 * Minimal service worker so browsers can offer "add to home screen" (2026-12-03).
 * It does not intercept or store anything (no fetch handler, no cache): the site, API and
 * admin are always loaded from the network as before. Review carefully before adding caching —
 * customer documents and API answers must never be stored.
 */
self.addEventListener('install', () => {
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim());
});
