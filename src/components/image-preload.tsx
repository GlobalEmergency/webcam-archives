'use client';

import { useEffect } from 'react';

interface ImagePreloadProps {
  urls: string[];
  priority?: 'high' | 'low';
}

/**
 * Component that injects <link rel="preload"> tags for images
 * This tells the browser to download images with high priority
 */
export function ImagePreload({ urls, priority = 'low' }: ImagePreloadProps) {
  useEffect(() => {
    if (urls.length === 0) return;

    const links: HTMLLinkElement[] = [];

    urls.forEach((url) => {
      if (!url) return;

      // Check if preload link already exists
      const existing = document.head.querySelector(`link[href="${url}"]`);
      if (existing) return;

      // Create preload link
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'image';
      link.href = url;
      if (priority === 'high') {
        link.setAttribute('fetchpriority', 'high');
      }

      document.head.appendChild(link);
      links.push(link);
    });

    // Cleanup: remove links when component unmounts
    return () => {
      links.forEach((link) => {
        if (link.parentNode) {
          link.parentNode.removeChild(link);
        }
      });
    };
  }, [urls, priority]);

  return null; // This component doesn't render anything
}
