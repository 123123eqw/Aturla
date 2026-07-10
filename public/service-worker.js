// ============================================
// Zuxop Service Worker - Push Notifications
// ============================================

const CACHE_NAME = 'zuxop-v1';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/favicon.ico',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png'
];

// Install event - cache static assets
self.addEventListener('install', (event) => {
  console.log('[SW] Service Worker installing...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[SW] Caching static assets');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => self.skipWaiting())
  );
});

// Activate event - clean old caches
self.addEventListener('activate', (event) => {
  console.log('[SW] Service Worker activating...');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch event - serve from cache or network
self.addEventListener('fetch', (event) => {
  // Skip non-GET requests
  if (event.request.method !== 'GET') return;
  
  // Skip API calls
  if (event.request.url.includes('/api/') || 
      event.request.url.includes('/rest/v1/') ||
      event.request.url.includes('supabase.co')) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) {
        return cached;
      }
      return fetch(event.request).then((response) => {
        // Don't cache non-successful responses
        if (!response || response.status !== 200) {
          return response;
        }
        // Clone and cache the response
        const responseToCache = response.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, responseToCache);
        });
        return response;
      }).catch(() => {
        // Return cached index.html for navigation requests when offline
        if (event.request.mode === 'navigate') {
          return caches.match('/index.html');
        }
      });
    })
  );
});

// ============================================
// PUSH NOTIFICATION HANDLING
// ============================================

// Push event - receive push from server
self.addEventListener('push', (event) => {
  console.log('[SW] Push received:', event);

  let data = {};
  try {
    data = event.data?.json() || {};
  } catch (e) {
    // If not JSON, treat as text
    data = {
      title: 'Zuxop',
      body: event.data?.text() || 'New notification',
      icon: '/icons/icon-192x192.png',
      badge: '/icons/icon-72x72.png'
    };
  }

  const title = data.title || 'Zuxop';
  const options = {
    body: data.body || 'Anda menerima notifikasi baru',
    icon: data.icon || '/icons/icon-192x192.png',
    badge: data.badge || '/icons/icon-72x72.png',
    tag: data.tag || 'zuxop-notification',
    requireInteraction: data.requireInteraction || false,
    renotify: data.renotify || false,
    silent: data.silent || false,
    
    // Actions (buttons on notification)
    actions: data.actions || [],
    
    // Data to pass when clicked
    data: {
      url: data.url || '/',
      ...data.data
    },

    // Visual options
    image: data.image || undefined,
    timestamp: data.timestamp || Date.now(),
    vibrate: data.vibrate || [200, 100, 200]
  };

  // For order notifications, add default actions
  if (data.type === 'order') {
    options.actions = [
      {
        action: 'view-order',
        title: 'Lihat Pesanan',
        icon: '/icons/icon-72x72.png'
      },
      {
        action: 'dismiss',
        title: 'Tutup',
        icon: '/icons/icon-72x72.png'
      }
    ];
  }

  // For payment notifications
  if (data.type === 'payment') {
    options.actions = [
      {
        action: 'view-invoice',
        title: 'Lihat Invoice',
        icon: '/icons/icon-72x72.png'
      }
    ];
  }

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

// Notification click event
self.addEventListener('notificationclick', (event) => {
  console.log('[SW] Notification clicked:', event);

  const notification = event.notification;
  const action = event.action;
  const data = notification.data || {};

  // Close the notification
  notification.close();

  let targetUrl = data.url || '/';

  // Handle different actions
  if (action === 'view-order' && data.orderId) {
    targetUrl = `/dashboard/orders?order=${data.orderId}`;
  } else if (action === 'view-invoice' && data.invoiceId) {
    targetUrl = `/invoice/${data.invoiceId}`;
  } else if (action === 'view-product' && data.productId) {
    targetUrl = `/product/${data.productId}`;
  } else if (action === 'dismiss') {
    // Just close, don't navigate
    return;
  }

  // Open or focus the app
  event.waitUntil(
    clients.matchAll({
      type: 'window',
      includeUncontrolled: true
    }).then((clientList) => {
      // Check if app is already open
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          // Focus existing window and navigate to target
          client.focus();
          client.postMessage({
            type: 'NOTIFICATION_CLICK',
            url: targetUrl,
            data: data
          });
          return;
        }
      }
      // Open new window if not found
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});

// Notification close event
self.addEventListener('notificationclose', (event) => {
  console.log('[SW] Notification closed:', event);
});

// Push subscription change event
self.addEventListener('pushsubscriptionchange', (event) => {
  console.log('[SW] Push subscription changed:', event);
  
  // Notify the main app to update subscription
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((clients) => {
      for (const client of clients) {
        client.postMessage({
          type: 'PUSH_SUBSCRIPTION_CHANGE',
          oldSubscription: event.oldSubscription,
          newSubscription: event.newSubscription
        });
      }
    })
  );
});

// Message from main app
self.addEventListener('message', (event) => {
  console.log('[SW] Message from app:', event.data);
  
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
