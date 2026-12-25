/* عامل الخدمة — مهامي اليومية
   يخزّن هيكل التطبيق مؤقتًا ليعمل دون اتصال، ويُظهر الإشعارات عند النقر عليها. */

const CACHE_VERSION = "v13";
const CACHE_NAME = "daily-tasks-shell-" + CACHE_VERSION;
const APP_SHELL = ["./", "./index.html", "./manifest.json"];
const OPTIONAL_ICONS = ["./icon-192.png", "./icon-512.png"];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(APP_SHELL).then(function () {
        return Promise.all(
          OPTIONAL_ICONS.map(function (url) {
            return cache.add(url).catch(function () {
              return undefined;
            });
          })
        );
      });
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (key) {
          return key !== CACHE_NAME;
        }).map(function (key) {
          return caches.delete(key);
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  const request = event.request;
  if (!request || request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch (error) {
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request, { cache: "no-cache" }).then(function (response) {
        if (!response || !response.ok) throw new Error("Navigation request failed");
        const copy = response.clone();
        caches.open(CACHE_NAME).then(function (cache) {
          return cache.put("./index.html", copy);
        }).catch(function () {});
        return response;
      }).catch(function () {
        return caches.open(CACHE_NAME).then(function (cache) {
          return cache.match("./index.html").then(function (cached) {
            if (cached) return cached;
            return cache.match("./");
          });
        }).then(function (cached) {
          if (cached) return cached;
          return new Response(
            "<!DOCTYPE html><html lang=\"ar\" dir=\"rtl\"><head><meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\"><title>مهامي اليومية</title></head><body><p>التطبيق غير متاح دون اتصال حاليًا. أعد المحاولة بعد استعادة الاتصال.</p></body></html>",
            {
              status: 200,
              headers: { "Content-Type": "text/html; charset=utf-8" }
            }
          );
        });
      })
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.match(request, { ignoreSearch: true }).then(function (cached) {
        if (cached) return cached;
        return fetch(request).then(function (response) {
          if (response && response.ok && response.type === "basic") {
            const copy = response.clone();
            cache.put(request, copy).catch(function () {});
          }
          return response;
        }).catch(function () {
          return cache.match("./index.html").then(function (shell) {
            if (shell) return shell;
            return Response.error();
          });
        });
      });
    })
  );
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  const scopeUrl = new URL("./", self.registration.scope);
  const targetUrl = scopeUrl.href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (clientList) {
      let existing = null;
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        try {
          const clientUrl = new URL(client.url);
          if (clientUrl.origin === scopeUrl.origin && clientUrl.pathname.indexOf(scopeUrl.pathname) === 0) {
            existing = client;
            break;
          }
        } catch (error) {}
      }
      if (existing) {
        return existing.focus().then(function (focused) {
          return focused || self.clients.openWindow(targetUrl);
        }).catch(function () {
          return self.clients.openWindow(targetUrl);
        });
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});
