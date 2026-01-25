// Service Worker for aggressive image caching
// This caches all webcam images for faster loading and offline access

const CACHE_NAME = 'webcam-archives-v3';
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
            return name !== CACHE_NAME && name !== IMAGE_CACHE_NAME && name.startsWith('webcam-');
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

  // Check if this is an API history request
  const isHistoryApi = url.pathname === '/api/webcams/history';

  if (isImage) {
    event.respondWith(handleImageRequest(request));
  } else if (isHistoryApi) {
    event.respondWith(handleApiRequest(request));
  }
});

/**
 * API Caching Strategy: Cache First
 * Ideal for immutable history data.
 * 1. Check cache.
 * 2. If hit, return immediately.
 * 3. If miss, fetch from network, cache it, and return.
 */
async function handleApiRequest(request) {
  const cache = await caches.open('webcam-api-history-v1');
  const cachedResponse = await cache.match(request);

  if (cachedResponse) {
    return cachedResponse;
  }

  try {
    const networkResponse = await fetch(request);
    if (networkResponse && networkResponse.status === 200) {
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch (error) {
    console.warn('[SW] API fetch failed:', error);
    return new Response(JSON.stringify({ error: 'Network error' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

/**
 * Image caching strategy: Cache First (Aggressive)
 * Optimized for immutable S3/CloudFront images.
 * 1. Check cache.
 * 2. If hit, return immediately (no background fetch).
 * 3. If miss, fetch from network, cache it, and return.
 */
async function handleImageRequest(request) {
  const cache = await caches.open(IMAGE_CACHE_NAME);
  const cachedResponse = await cache.match(request);

  if (cachedResponse) {
    return cachedResponse;
  }

  try {
    const networkResponse = await fetch(request);
    // Only cache valid images
    if (networkResponse && networkResponse.status === 200) {
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch (error) {
    console.warn('[SW] Image fetch failed:', request.url, error);
    // Return transparent pixel as fallback
    return new Response(
      '<svg width="1" height="1" xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1" fill="transparent"/></svg>',
      {
        headers: { 'Content-Type': 'image/svg+xml' },
        status: 200,
      }
    );
  }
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
