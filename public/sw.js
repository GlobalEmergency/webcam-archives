// Service Worker for aggressive image caching
// This caches all webcam images for faster loading and offline access

const CACHE_NAME = 'webcam-archives-v1';
const IMAGE_CACHE_NAME = 'webcam-images-v1';

// Cache strategy: Network First with Cache Fallback
// - Try network first for fresh content
// - Fallback to cache if network fails
// - Always update cache with network response

self.addEventListener('install', (event) => {
  console.log('[SW] Installing service worker...');
  // Force the waiting service worker to become active
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  console.log('[SW] Activating service worker...');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => {
            // Delete old caches
            return (
              name !== CACHE_NAME &&
              name !== IMAGE_CACHE_NAME &&
              name.startsWith('webcam-')
            );
          })
          .map((name) => caches.delete(name))
      );
    })
  );
  // Take control of all clients immediately
  return self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only cache GET requests
  if (request.method !== 'GET') return;

  // Check if this is an image request
  const isImage =
    request.destination === 'image' ||
    /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(url.pathname) ||
    url.hostname.includes('s3') ||
    url.hostname.includes('cloudfront');

  if (isImage) {
    event.respondWith(handleImageRequest(request));
  }
});

/**
 * Image caching strategy: Stale-While-Revalidate with long-term cache
 * 1. Return cached image immediately if available (fast!)
 * 2. Fetch new version in background and update cache
 * 3. If no cache and network fails, show nothing (image will retry)
 */
async function handleImageRequest(request) {
  const cache = await caches.open(IMAGE_CACHE_NAME);

  // Try to get from cache first
  const cachedResponse = await cache.match(request);

  // Fetch from network (don't await yet)
  const fetchPromise = fetch(request)
    .then((response) => {
      // Only cache successful responses
      if (response && response.status === 200) {
        // Clone the response because it can only be consumed once
        cache.put(request, response.clone());
      }
      return response;
    })
    .catch((error) => {
      console.warn('[SW] Network fetch failed for:', request.url, error);
      return null;
    });

  // Return cached response immediately if available, otherwise wait for network
  if (cachedResponse) {
    // Update cache in background (stale-while-revalidate)
    fetchPromise.catch(() => {}); // Suppress unhandled rejection
    return cachedResponse;
  }

  // No cache available, wait for network response
  const networkResponse = await fetchPromise;
  if (networkResponse) {
    return networkResponse;
  }

  // Network failed and no cache available
  // Return a simple transparent pixel as fallback
  return new Response(
    '<svg width="1" height="1" xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1" fill="transparent"/></svg>',
    {
      headers: { 'Content-Type': 'image/svg+xml' },
      status: 200,
    }
  );
}

/**
 * Message handler for cache management
 * Allows the app to clear cache or get cache stats
 */
self.addEventListener('message', (event) => {
  if (event.data.action === 'clearCache') {
    event.waitUntil(
      caches.delete(IMAGE_CACHE_NAME).then(() => {
        console.log('[SW] Image cache cleared');
        event.ports[0].postMessage({ success: true });
      })
    );
  }

  if (event.data.action === 'getCacheSize') {
    event.waitUntil(
      caches.open(IMAGE_CACHE_NAME).then(async (cache) => {
        const keys = await cache.keys();
        event.ports[0].postMessage({ size: keys.length });
      })
    );
  }
});
