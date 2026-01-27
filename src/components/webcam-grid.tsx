'use client';

import { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { WebcamCard } from './webcam-card';
import { WebcamViewer } from './webcam-viewer';
import type { WebcamWithLatestSnapshot } from '@/lib/types/webcam';
import { useDelayedImagePreload } from '@/hooks/useImagePreload';

const PAGE_SIZE = 50;

interface PaginationInfo {
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

interface WebcamGridProps {
  searchQuery?: string;
  onEdit?: (webcam: WebcamWithLatestSnapshot) => void;
  showAdminButtons?: boolean;
  activeFilter?: 'all' | 'true' | 'false';
  refreshTrigger?: number;
}

export function WebcamGrid({
  searchQuery = '',
  onEdit,
  showAdminButtons = false,
  activeFilter = 'true', // Default to active only for main page, but admin might override
  refreshTrigger = 0
}: WebcamGridProps) {
  const [webcams, setWebcams] = useState<WebcamWithLatestSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [selectedWebcam, setSelectedWebcam] = useState<WebcamWithLatestSnapshot | null>(null);
  const [pagination, setPagination] = useState<PaginationInfo | null>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);

  const loadWebcams = useCallback(async (offset = 0, append = false) => {
    try {
      if (offset === 0) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }

      let url = `/api/webcams?limit=${PAGE_SIZE}&offset=${offset}`;

      // Apply active filter
      // If we are showing specific filter (all/true/false), pass it
      // Default behavior on API is active=true if param missing, but we can be explicit
      if (activeFilter !== 'true') {
        url += `&active=${activeFilter}`;
      } else {
        // Even if 'true', we might want to be explicit to match API expectation if default changes
        url += `&active=true`;
      }

      if (searchQuery) {
        url += `&search=${encodeURIComponent(searchQuery)}`;
      }

      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to load webcams');

      const result = await response.json();

      if (append) {
        setWebcams((prev) => [...prev, ...result.data]);
      } else {
        setWebcams(result.data);
      }
      setPagination(result.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [searchQuery, activeFilter]);

  const loadMore = useCallback(() => {
    if (pagination && pagination.hasMore && !loadingMore) {
      loadWebcams(pagination.offset + pagination.limit, true);
    }
  }, [pagination, loadingMore, loadWebcams]);

  // Initial load and auto-refresh
  useEffect(() => {
    loadWebcams(0, false);

    // Auto-refresh first page every 5 minutes
    const interval = setInterval(() => loadWebcams(0, false), 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [loadWebcams, refreshTrigger]); // Reload when refreshTrigger changes

  // Intersection Observer for infinite scroll
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && pagination?.hasMore && !loadingMore) {
          loadMore();
        }
      },
      { threshold: 0.1 }
    );

    if (loadMoreRef.current) {
      observer.observe(loadMoreRef.current);
    }

    return () => observer.disconnect();
  }, [pagination, loadingMore, loadMore]);

  // Sort webcams: active first, then inactive
  const sortedWebcams = useMemo(() => {
    // If searching or filtering specifically, maybe don't re-sort as much?
    // But default sort active first is good.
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

  // Preload visible webcam thumbnails
  const thumbnailUrls = useMemo(
    () => webcams.slice(0, PAGE_SIZE).map((w) => w.snapshots?.[0]?.s3Url).filter(Boolean) as string[],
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
        <h3 className="mb-2 text-xl font-semibold text-white">No webcams found</h3>
        <p className="text-gray-300">Try adjusting your filters or add a new webcam.</p>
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
      {/* Pagination info */}
      {pagination && (
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm text-gray-400">
            Mostrando {webcams.length} de {pagination.total.toLocaleString()} webcams
          </p>
          {pagination.hasMore && (
            <button
              onClick={loadMore}
              disabled={loadingMore}
              className="rounded-lg bg-purple-600/20 px-4 py-2 text-sm font-medium text-purple-400 transition-colors hover:bg-purple-600/30 disabled:opacity-50"
            >
              {loadingMore ? 'Cargando...' : 'Cargar más'}
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {sortedWebcams.map((webcam) => (
          <WebcamCard
            key={webcam.id}
            webcam={webcam}
            onUpdate={() => loadWebcams(0, false)}
            onEdit={onEdit}
            // In Card: onUpdate is used for Edit button AND for refresh after capture/delete.
            // If I pass onEdit to Card, it uses it for Edit button.
            // If I pass onUpdate to Card, it uses it for refresh.
            // Wait, let's check Card implementation again.
            // ... {onUpdate && <button onClick={() => onUpdate()}>Edit</button>} ...
            // Ah, I implemented it so onUpdate IS the edit action if it's the 2nd button?
            // "if onUpdate is provided, render Edit button calling onUpdate".
            // AND "if capture/delete success, call onUpdate".
            // This is a conflict. `onUpdate` is overloaded.
            // In Card, for Capture/Delete success: `onUpdate?.()`
            // In Card, for Edit button: `onClick={() => onUpdate()}`
            // This is bad if they mean different things.
            // Typically onUpdate means "data changed, please refresh".
            // Edit button should be a separate prop or I should fix Card.
            // Let's check Card replacement I just did.
            // ... {onUpdate && ( <button onClick={() => onUpdate()}>Edit</button> )} ...
            // This means I'm using onUpdate as "Edit Callback".
            // But handleCapture calls onUpdate too.
            // So if I click Edit, it calls onUpdate.
            // If I Capture, it calls onUpdate.
            // If onUpdate opens a modal, then capturing will open the modal? YES.
            // This is a BUG in my Card refactor.
            // I should have added a separate `onEdit` prop to Card.
            // Re-reading my plan: "Add onEdit prop to WebcamCard".
            // Re-reading my code replacement for Card:
            // I used `onUpdate` for the Edit button!
            // I made a mistake in the previous step.
            // I need to fix WebcamCard first to have distinct `onRefresh` (was onUpdate) and `onEdit`.
            // The original prop was `onUpdate`.
            // I should add `onEdit` and use THAT for the edit button.

            // Correction in this current step: I will fix WebcamCard AND update WebcamGrid.
            // Or I should revert/fix WebcamCard in a separate step?
            // "Use the multi_replace_file_content tool to edit an existing file."
            // I can fix WebcamCard here too? No, different file.
            // I will return to fix WebcamCard in next step or now?
            // I am currently editing WebcamGrid. I can assume I will fix WebcamCard.
            // So in WebcamGrid, I will pass `onEdit={onEdit}` and `onUpdate={() => loadWebcams(0, false)}`.

            onImageClick={() => handleOpenViewer(webcam)}
            showAdminButtons={showAdminButtons}
          // Logic for onEdit will be passed IF I fix Card to accept it.
          />
        ))}
      </div>


      {/* Infinite scroll trigger */}
      {pagination?.hasMore && (
        <div ref={loadMoreRef} className="flex h-20 items-center justify-center">
          {loadingMore && (
            <div className="flex items-center gap-2 text-gray-400">
              <svg
                className="h-5 w-5 animate-spin"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              <span>Cargando más webcams...</span>
            </div>
          )}
        </div>
      )}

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
