/*
 * Mercearia Pro Cloud — Service Worker (PWA)
 * Assinatura de propriedade (UUID v5): 2dfce9de-de4b-57ae-a291-a170c20195cd
 *
 * Cache versionado: mercearia-pro-cloud-v1
 * Estratégias:
 *   - cache-first para assets e navegação (app shell, roteamento por hash #/)
 *   - network-first para dados do Supabase, com fallback de cache
 *   - stale-while-revalidate para imagens
 * NUNCA cachear requisições de pagamento/checkout:
 *   checkout.infinitepay.io e /functions/v1/create-checkout
 *
 * O catálogo offline é persistido pelo app em IndexedDB (mercearia_pro_cloud_db);
 * este SW apenas guarda o shell e as respostas HTTP de catálogo/imagens.
 */

/* global self, caches, fetch */

var CACHE_NAME = 'mercearia-pro-cloud-v1';
var SIGNATURE = '2dfce9de-de4b-57ae-a291-a170c20195cd';
var PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './offline.html'
];
var OFFLINE_RESPONSE = new Response(
  '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Você está offline</title>' +
  '<body style="font-family:sans-serif;text-align:center;padding:2rem">' +
  '<h1>Você está offline</h1><button onclick="location.reload()">Tentar novamente</button></body></html>',
  { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
);

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) { return cache.addAll(PRECACHE_URLS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys
          .filter(function (key) { return key.indexOf('mercearia-pro-cloud-') === 0 && key !== CACHE_NAME; })
          .map(function (key) { return caches.delete(key); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('message', function (event) {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function isPaymentRequest(url) {
  var href = url.href.toLowerCase();
  return href.indexOf('checkout.infinitepay.io') !== -1 ||
    href.indexOf('/functions/v1/create-checkout') !== -1;
}

function isSupabaseRequest(url) {
  return url.hostname === 'supabase.co' || url.hostname.endsWith('.supabase.co') ||
    url.pathname.indexOf('/rest/v1/') !== -1 ||
    url.pathname.indexOf('/auth/v1/') !== -1 ||
    url.pathname.indexOf('/storage/v1/') !== -1 ||
    url.pathname.indexOf('/functions/v1/') !== -1;
}

function isImageRequest(request) {
  if (request.destination === 'image') return true;
  return /\.(png|jpe?g|gif|svg|webp|avif|ico)(\?|$)/i.test(new URL(request.url).pathname);
}

/* cache-first: responde do cache e atualiza o shell em segundo plano */
function cacheFirst(request) {
  var cachePromise = caches.open(CACHE_NAME);
  return cachePromise.then(function (cache) {
    return cache.match(request).then(function (cached) {
      if (cached) return cached;
      return fetch(request).then(function (response) {
        if (response && response.ok && response.type === 'basic') {
          cache.put(request, response.clone());
        }
        return response;
      });
    });
  });
}

/* navegação: cache-first com revalidação silenciosa; offline.html como fallback */
function navigationHandler(request) {
  var cachePromise = caches.open(CACHE_NAME);
  return cachePromise.then(function (cache) {
    return cache.match(request)
      .then(function (hit) { return hit || cache.match('./index.html'); })
      .then(function (hit) { return hit || cache.match('./'); })
      .then(function (cached) {
        if (cached) {
          fetch(request).then(function (response) {
            if (response && response.ok && response.type === 'basic') {
              return cache.put('./index.html', response.clone());
            }
            return undefined;
          }).catch(function () { return undefined; });
          return cached;
        }
        return fetch(request).then(function (response) {
          if (response && response.ok && response.type === 'basic') {
            cache.put('./index.html', response.clone());
          }
          return response;
        }).catch(function () {
          return cache.match('./offline.html').then(function (offline) {
            return offline || OFFLINE_RESPONSE.clone();
          });
        });
      });
  });
}

/* network-first para dados do Supabase; fallback de cache quando offline */
function networkFirst(request) {
  var cachePromise = caches.open(CACHE_NAME);
  return cachePromise.then(function (cache) {
    return fetch(request).then(function (response) {
      if (response && response.ok) {
        cache.put(request, response.clone());
      }
      return response;
    }).catch(function () {
      return cache.match(request).then(function (cached) {
        if (cached) return cached;
        return new Response(
          JSON.stringify({ offline: true, data: [], signature: SIGNATURE }),
          { status: 503, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } }
        );
      });
    });
  });
}

/* stale-while-revalidate para imagens */
function staleWhileRevalidate(request) {
  var cachePromise = caches.open(CACHE_NAME);
  return cachePromise.then(function (cache) {
    return cache.match(request).then(function (cached) {
      var revalidated = fetch(request).then(function (response) {
        if (response && response.ok && (response.type === 'basic' || response.type === 'opaque')) {
          cache.put(request, response.clone());
        }
        return response;
      }).catch(function () { return cached || OFFLINE_RESPONSE.clone(); });

      return cached || revalidated;
    });
  });
}

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url;
  try { url = new URL(request.url); } catch (error) { return; }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Pagamentos/checkout: sempre rede, nunca cache, nunca fallback.
  if (isPaymentRequest(url)) {
    event.respondWith(fetch(request));
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(navigationHandler(request));
    return;
  }

  if (isSupabaseRequest(url)) {
    event.respondWith(networkFirst(request));
    return;
  }

  if (isImageRequest(request)) {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith(cacheFirst(request));
    return;
  }

  // Demais recursos de terceiros: pass-through sem cache.
  event.respondWith(fetch(request));
});
