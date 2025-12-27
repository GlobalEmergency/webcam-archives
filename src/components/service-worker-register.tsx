'use client';

import { useEffect } from 'react';

/**
 * Component to register the Service Worker for aggressive image caching
 * Should be included once in the root layout
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      // Register service worker
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then((registration) => {
          console.log('✅ Service Worker registered successfully:', registration.scope);

          // Check for updates every 5 minutes
          setInterval(
            () => {
              registration.update();
            },
            5 * 60 * 1000
          );
        })
        .catch((error) => {
          console.warn('❌ Service Worker registration failed:', error);
        });

      // Listen for Service Worker updates
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        console.log('🔄 Service Worker updated');
      });
    }
  }, []);

  return null; // This component doesn't render anything
}

/**
 * Utility function to clear the image cache
 * Can be called from anywhere in the app
 */
export async function clearImageCache(): Promise<boolean> {
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    const controller = navigator.serviceWorker.controller;
    return new Promise((resolve) => {
      const messageChannel = new MessageChannel();
      messageChannel.port1.onmessage = (event) => {
        resolve(event.data.success || false);
      };

      controller.postMessage(
        { action: 'clearCache' },
        [messageChannel.port2]
      );
    });
  }
  return false;
}

/**
 * Utility function to get cache size
 * Returns the number of cached images
 */
export async function getImageCacheSize(): Promise<number> {
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    const controller = navigator.serviceWorker.controller;
    return new Promise((resolve) => {
      const messageChannel = new MessageChannel();
      messageChannel.port1.onmessage = (event) => {
        resolve(event.data.size || 0);
      };

      controller.postMessage(
        { action: 'getCacheSize' },
        [messageChannel.port2]
      );
    });
  }
  return 0;
}
