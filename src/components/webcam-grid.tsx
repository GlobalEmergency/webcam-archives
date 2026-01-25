'use client';

import { useEffect, useState, useMemo } from 'react';
import { WebcamCard } from './webcam-card';
import { WebcamViewer } from './webcam-viewer';
import type { WebcamWithLatestSnapshot } from '@/lib/types/webcam';
import { useDelayedImagePreload } from '@/hooks/useImagePreload';

export function WebcamGrid() {
  const [webcams, setWebcams] = useState<WebcamWithLatestSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [selectedWebcam, setSelectedWebcam] = useState<WebcamWithLatestSnapshot | null>(null);

  const loadWebcams = async () => {
    try {
      const response = await fetch('/api/webcams');
      if (!response.ok) throw new Error('Failed to load webcams');
      const data = await response.json();
      setWebcams(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWebcams();

    // Auto-refresh every 5 minutes
    const interval = setInterval(loadWebcams, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // Sort webcams: active first, then inactive
  const sortedWebcams = useMemo(() => {
    const isWebcamActive = (webcam: WebcamWithLatestSnapshot): boolean => {
      if (!webcam.active) return false;
      const lastSnapshot = webcam.snapshots?.[0];
      if (!lastSnapshot) return false;
      const lastCaptureTime = new Date(lastSnapshot.capturedAt).getTime();
      const oneHourAgo = Date.now() - 60 * 60 * 1000;
      return lastCaptureTime > oneHourAgo;
    };

    return [...webcams].sort((a, b) => {
      const aActive = isWebcamActive(a);
      const bActive = isWebcamActive(b);
      if (aActive === bActive) return 0;
      return aActive ? -1 : 1;
    });
  }, [webcams]);

  // Preload all webcam thumbnails after 1 second delay (after critical content loads)
  const thumbnailUrls = useMemo(
    () => webcams.map((w) => w.snapshots?.[0]?.s3Url).filter(Boolean) as string[],
    [webcams]
  );
  useDelayedImagePreload(thumbnailUrls, 1000);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="text-white">Loading webcams...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="glass rounded-lg p-8 text-center">
        <p className="text-red-400">Error: {error}</p>
      </div>
    );
  }

  if (webcams.length === 0) {
    return (
      <div className="glass rounded-lg p-12 text-center">
        <svg
          className="mx-auto mb-4 h-16 w-16 text-gray-400"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"
          />
          <circle cx="12" cy="13" r="4" />
        </svg>
        <h3 className="mb-2 text-xl font-semibold text-white">No webcams configured</h3>
        <p className="text-gray-300">Add your first webcam to start monitoring</p>
      </div>
    );
  }

  const handleOpenViewer = (webcam: WebcamWithLatestSnapshot) => {
    setSelectedWebcam(webcam);
    setViewerOpen(true);
  };

  const handleCloseViewer = () => {
    setViewerOpen(false);
    setSelectedWebcam(null);
  };

  return (
    <>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {sortedWebcams.map((webcam) => (
          <WebcamCard
            key={webcam.id}
            webcam={webcam}
            onUpdate={loadWebcams}
            onImageClick={() => handleOpenViewer(webcam)}
            showAdminButtons={false}
          />
        ))}
      </div>

      {selectedWebcam && (
        <WebcamViewer
          isOpen={viewerOpen}
          onClose={handleCloseViewer}
          initialWebcam={selectedWebcam}
          allWebcams={webcams}
        />
      )}
    </>
  );
}
