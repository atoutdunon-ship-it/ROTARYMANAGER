'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// RotaryManager — Service Worker
// Version : mise à jour automatique à chaque déploiement
// ─────────────────────────────────────────────────────────────────────────────

const APP_VERSION   = '2.3.0';
const CACHE_NAME    = 'clubmanager-v' + APP_VERSION;
const DATA_CACHE    = 'clubmanager-data-v1';

// Fichiers constituant le "shell" de l'application (mis en cache pour offline)
const APP_SHELL = [
  './',
  './index.html',
  './dashboard.html',
  './landing.html',
  './checkout-success.html',
  './manifest.json',
  './css/style.css',
  './js/config.js',
  './js/license.js',
  './js/storage.js',
  './js/datastore.js',
  './js/setup.js',
  './js/auth.js',
  './js/app.js',
  './js/dashboard.js',
  './js/admin.js',
  './js/members.js',
  './js/documents.js',
  './js/commercial.js',
  './js/newsletter.js',
  './js/comptabilite.js',
  './js/cotisations.js',
  './js/projets.js',
  './js/courriers.js',
  './js/assemblees.js',
  './js/abonnements.js',
  './js/gantt.js',
  './js/n8n.js',
  './img/icons/icon-192.png',
  './img/icons/icon-512.png',
  // CDN critiques mis en cache (Bootstrap, FontAwesome, Chart.js, SheetJS)
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css',
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/js/bootstrap.bundle.min.js',
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js',
  'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'
];

// ── Installation : mise en cache du shell ──────────────────────────────────
self.addEventListener('install', function(event) {
  console.log('[SW] Installation version', APP_VERSION);
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      // On met en cache les fichiers locaux en priorité, CDN en best-effort
      var localFiles = APP_SHELL.filter(function(url) { return !url.startsWith('http'); });
      var cdnFiles   = APP_SHELL.filter(function(url) { return url.startsWith('http'); });

      return cache.addAll(localFiles).then(function() {
        // CDN en best-effort (ne bloque pas l'install si indisponible)
        return Promise.allSettled(cdnFiles.map(function(url) {
          return cache.add(url).catch(function(e) {
            console.warn('[SW] CDN non mis en cache (offline?) :', url);
          });
        }));
      });
    }).then(function() {
      console.log('[SW] App shell mis en cache');
      return self.skipWaiting(); // Active immédiatement
    })
  );
});

// ── Activation : nettoyage des anciens caches ──────────────────────────────
self.addEventListener('activate', function(event) {
  console.log('[SW] Activation version', APP_VERSION);
  event.waitUntil(
    caches.keys().then(function(cacheNames) {
      return Promise.all(
        cacheNames.filter(function(name) {
          // Supprimer tous les anciens caches rotarymanager (sauf le courant et data)
          return name.startsWith('clubmanager-v') && name !== CACHE_NAME;
        }).map(function(name) {
          console.log('[SW] Suppression ancien cache :', name);
          return caches.delete(name);
        })
      );
    }).then(function() {
      return self.clients.claim();
    })
  );
});

// ── Interception des requêtes : Cache-first pour l'app shell ──────────────
self.addEventListener('fetch', function(event) {
  var url = new URL(event.request.url);

  // Ne pas intercepter les requêtes non-GET ou cross-origin non prévues
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then(function(cachedResponse) {
      if (cachedResponse) {
        // Mise à jour en arrière-plan (stale-while-revalidate)
        var fetchPromise = fetch(event.request).then(function(networkResponse) {
          if (networkResponse && networkResponse.status === 200) {
            var responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then(function(cache) {
              cache.put(event.request, responseToCache);
            });
          }
          return networkResponse;
        }).catch(function() { /* Hors-ligne : cache suffit */ });

        return cachedResponse;
      }

      // Pas dans le cache : réseau avec fallback cache
      return fetch(event.request).then(function(networkResponse) {
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type === 'opaque') {
          return networkResponse;
        }
        var responseToCache = networkResponse.clone();
        caches.open(CACHE_NAME).then(function(cache) {
          cache.put(event.request, responseToCache);
        });
        return networkResponse;
      }).catch(function() {
        // Hors-ligne et pas en cache : page offline
        if (event.request.destination === 'document') {
          return caches.match('./index.html');
        }
      });
    })
  );
});

// ── Détection de mise à jour : notifie tous les clients ───────────────────
self.addEventListener('message', function(event) {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data && event.data.type === 'GET_VERSION') {
    event.source.postMessage({ type: 'VERSION', version: APP_VERSION });
  }
});

// Notifier les clients quand une nouvelle version est activée
self.addEventListener('activate', function(event) {
  event.waitUntil(
    self.clients.matchAll({ includeUncontrolled: true }).then(function(clients) {
      clients.forEach(function(client) {
        client.postMessage({ type: 'SW_UPDATED', version: APP_VERSION });
      });
    })
  );
});
