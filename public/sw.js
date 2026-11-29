// CareCycle Service Worker (Stage 7)
// Handles displaying notifications and focusing CareCycle when a notification is clicked.
// Note: Closed-browser Web Push delivery also requires a backend push server with VAPID keys (Stage 10).

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Listen for Web Push payloads sent from a backend push service (wired in Stage 10)
self.addEventListener('push', (event) => {
  let payload = {
    title: 'CareCycle Reminder',
    body: 'Time for your scheduled care task.',
    tag: 'carecycle-reminder',
  };

  if (event.data) {
    try {
      payload = { ...payload, ...event.data.json() };
    } catch {
      payload.body = event.data.text();
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/favicon.svg',
      badge: '/favicon.svg',
      tag: payload.tag,
    })
  );
});

// Focus an open CareCycle tab or open a new one when the user clicks a notification
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow('/');
        }
        return undefined;
      })
  );
});

