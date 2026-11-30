/* Fairwayd push events loaded by the existing Workbox-generated service worker.
 * Notification details are only included for authorized recipients by the API.
 */
/* global self */
self.addEventListener('push', function (event) {
  var payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (_error) {
    payload = {};
  }
  var title = typeof payload.title === 'string' && payload.title.length <= 120
    ? payload.title : 'Fairwayd';
  var rawPath = typeof payload.path === 'string' ? payload.path : '/trips';
  // Restrict navigation to known same-origin notification destinations.
  var allowed = rawPath.startsWith('/trips/') || rawPath === '/trips' ||
    rawPath === '/feed' || rawPath.startsWith('/feed?') ||
    rawPath.startsWith('/feed#') || rawPath === '/follow-requests' ||
    (rawPath.startsWith('/u/') && rawPath.length > 3 && !rawPath.slice(3).includes('/'));
  var path = allowed && !rawPath.startsWith('//') ? rawPath : '/';
  event.waitUntil((async function () {
    // The Badging API is optional; a missing implementation must never block push.
    if (typeof payload.unreadCount === 'number' && Number.isFinite(payload.unreadCount)) {
      try {
        if (payload.unreadCount > 0 && self.navigator && typeof self.navigator.setAppBadge === 'function') {
          await self.navigator.setAppBadge(payload.unreadCount);
        } else if (payload.unreadCount === 0 && self.navigator && typeof self.navigator.clearAppBadge === 'function') {
          await self.navigator.clearAppBadge();
        }
      } catch (_badgeError) {
        // Continue showing the notification.
      }
    }
    await self.registration.showNotification(title, {
    body: typeof payload.body === 'string' && payload.body.length > 0
      ? payload.body.slice(0, 300) : 'There is an update to one of your trips.',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: typeof payload.tag === 'string' ? payload.tag.slice(0, 100) : 'fairwayd-trip',
    silent: false, // Use the operating system's notification channel, sound and DND preferences.
    data: { path: path },
  });
  })());
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var path = event.notification.data && event.notification.data.path || '/trips';
  var url = new URL(path, self.location.origin);
  var safeDestination = url.pathname === '/trips' || url.pathname.startsWith('/trips/') ||
    url.pathname === '/feed' || url.pathname === '/follow-requests' ||
    (url.pathname.startsWith('/u/') && url.pathname.length > 3 && !url.pathname.slice(3).includes('/'));
  if (url.origin !== self.location.origin || !safeDestination) {
    url = new URL('/', self.location.origin);
  }
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then(function (clients) {
      for (var i = 0; i < clients.length; i++) {
        if (clients[i].url === url.href && 'focus' in clients[i]) return clients[i].focus();
      }
      return self.clients.openWindow(url.href);
    }));
});
