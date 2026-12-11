/* TQUiDO Web Push Service Worker Listener */
self.addEventListener('push', function (event) {
  var payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch (e) {
      payload = {
        title: 'Escaneo QR · TQUiDO',
        body: event.data.text(),
      };
    }
  }

  var title =
    typeof payload.title === 'string' && payload.title.trim()
      ? payload.title.trim()
      : 'Escaneo QR · TQUiDO';
  var body =
    typeof payload.body === 'string' && payload.body.trim()
      ? payload.body.trim()
      : 'Alguien escaneó una pulsera o plaquita TQUiDO. Toca para abrir.';
  var rawUrl = typeof payload.url === 'string' ? payload.url.trim() : '/panel';
  var safeUrl = rawUrl.indexOf('/') === 0 && rawUrl.indexOf('//') !== 0 ? rawUrl : '/panel';
  var tag =
    typeof payload.tag === 'string' && payload.tag.trim()
      ? payload.tag.trim()
      : 'tquido_scan';
  var modoPerdido = Boolean(payload.modoPerdido);

  var options = {
    body: body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: tag,
    renotify: true,
    requireInteraction: modoPerdido,
    vibrate: modoPerdido ? [220, 100, 220, 100, 320] : [180, 80, 180],
    data: { url: safeUrl },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var rawUrl =
    event.notification.data && typeof event.notification.data.url === 'string'
      ? event.notification.data.url.trim()
      : '/panel';
  var safePath = rawUrl.indexOf('/') === 0 && rawUrl.indexOf('//') !== 0 ? rawUrl : '/panel';
  var targetUrl = new URL(safePath, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      for (var i = 0; i < clientList.length; i++) {
        var client = clientList[i];
        if (client.url.indexOf(self.location.origin) === 0) {
          if ('navigate' in client && typeof client.navigate === 'function') {
            return client.navigate(targetUrl).then(function (navigated) {
              return (navigated || client).focus();
            });
          }
          if ('focus' in client) {
            return client.focus();
          }
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
