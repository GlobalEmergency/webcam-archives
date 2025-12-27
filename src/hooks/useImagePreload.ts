import { useEffect, useRef } from 'react';

/**
 * Custom hook to preload images in the background
 * Supports preloading multiple images with priority-based loading
 */
export function useImagePreload(urls: string[], enabled: boolean = true) {
  const preloadedImages = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!enabled || urls.length === 0) return;

    const imagesToPreload = urls.filter((url) => url && !preloadedImages.current.has(url));

    if (imagesToPreload.length === 0) return;

    // Create Image objects to trigger browser preload
    const images = imagesToPreload.map((url) => {
      const img = new Image();
      img.src = url;

      // Mark as preloaded once loaded
      img.onload = () => {
        preloadedImages.current.add(url);
      };

      img.onerror = () => {
        console.warn(`Failed to preload image: ${url}`);
      };

      return img;
    });

    // Cleanup function
    return () => {
      images.forEach((img) => {
        img.src = ''; // Cancel ongoing requests
      });
    };
  }, [urls, enabled]);

  return {
    isPreloaded: (url: string) => preloadedImages.current.has(url),
    clearCache: () => preloadedImages.current.clear(),
  };
}

/**
 * Hook to preload adjacent images in a timeline/carousel
 * Preloads N images before and after the current index
 */
export function useAdjacentImagePreload(
  images: string[],
  currentIndex: number,
  preloadCount: number = 3
) {
  const urlsToPreload: string[] = [];

  // Preload next N images
  for (let i = 1; i <= preloadCount; i++) {
    const nextIndex = currentIndex + i;
    if (nextIndex < images.length && images[nextIndex]) {
      urlsToPreload.push(images[nextIndex]);
    }
  }

  // Preload previous N images
  for (let i = 1; i <= preloadCount; i++) {
    const prevIndex = currentIndex - i;
    if (prevIndex >= 0 && images[prevIndex]) {
      urlsToPreload.push(images[prevIndex]);
    }
  }

  return useImagePreload(urlsToPreload, true);
}

/**
 * Hook to preload all images from a list with optional delay
 * Useful for preloading all webcam thumbnails after initial page load
 */
export function useDelayedImagePreload(urls: string[], delayMs: number = 1000) {
  const shouldPreload = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      shouldPreload.current = true;
    }, delayMs);

    return () => clearTimeout(timer);
  }, [delayMs]);

  return useImagePreload(urls, shouldPreload.current);
}
