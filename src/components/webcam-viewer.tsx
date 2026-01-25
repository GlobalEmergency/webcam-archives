'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import Image from 'next/image';
import type { Snapshot, WebcamWithLatestSnapshot } from '@/lib/types/webcam';
import { useAdjacentImagePreload } from '@/hooks/useImagePreload';
import { ImagePreload } from './image-preload';
import { useAuth } from '@/contexts/auth-context';
import {
  trackWebcamView,
  trackSnapshotNavigate,
  trackWebcamSwitch,
  trackZoomChange,
  trackPanInteraction,
  trackKeyboardNavigation,
  trackTouchGesture,
  trackSponsorClick,
} from '@/lib/analytics';

interface WebcamViewerProps {
  isOpen: boolean;
  onClose: () => void;
  initialWebcam: WebcamWithLatestSnapshot;
  allWebcams: WebcamWithLatestSnapshot[];
  initialSnapshotId?: string | null;
}

export function WebcamViewer({
  isOpen,
  onClose,
  initialWebcam,
  allWebcams,
  initialSnapshotId,
}: WebcamViewerProps) {
  const { user } = useAuth();
  const [currentWebcam, setCurrentWebcam] = useState(initialWebcam);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [currentSnapshotIndex, setCurrentSnapshotIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [isDragging, setIsDragging] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [targetTimestamp, setTargetTimestamp] = useState<Date | null>(null);
  const [targetSnapshotId, setTargetSnapshotId] = useState<string | null>(
    initialSnapshotId || null
  );
  const [totalAvailableSnapshots, setTotalAvailableSnapshots] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);
  const [hasMoreSnapshots, setHasMoreSnapshots] = useState(false);

  const imageRef = useRef<HTMLDivElement>(null);
  const touchStartY = useRef(0);
  const touchStartX = useRef(0);
  const initialDistance = useRef(0);
  const lastZoom = useRef(1);
  const hasInitializedSnapshot = useRef(false);
  const hasLoadedInitialSnapshots = useRef<string | boolean>(false);

  // Preload adjacent images (3 before and 3 after current) for smooth navigation
  const snapshotUrls = snapshots.map((s) => s.s3Url);
  useAdjacentImagePreload(snapshotUrls, currentSnapshotIndex, 3);

  // High-priority preload for current image and next 2 images (using link rel="preload")
  const priorityPreloadUrls = useMemo(() => {
    const urls: string[] = [];
    // Current image
    if (snapshots[currentSnapshotIndex]?.s3Url) {
      urls.push(snapshots[currentSnapshotIndex].s3Url);
    }
    // Next 2 images
    for (let i = 1; i <= 2; i++) {
      const nextIndex = currentSnapshotIndex + i;
      if (nextIndex < snapshots.length && snapshots[nextIndex]?.s3Url) {
        urls.push(snapshots[nextIndex].s3Url);
      }
    }
    return urls;
  }, [snapshots, currentSnapshotIndex]);

  // Helper function to find closest snapshot index to a target timestamp
  const findClosestSnapshotIndex = useCallback((snaps: Snapshot[], targetDate: Date): number => {
    if (snaps.length === 0) return 0;

    let closestIndex = 0;
    let minDiff = Math.abs(new Date(snaps[0].capturedAt).getTime() - targetDate.getTime());

    for (let i = 1; i < snaps.length; i++) {
      const diff = Math.abs(new Date(snaps[i].capturedAt).getTime() - targetDate.getTime());
      if (diff < minDiff) {
        minDiff = diff;
        closestIndex = i;
      }
    }

    return closestIndex;
  }, []);

  // Fetch snapshots for current webcam with pagination
  const fetchSnapshots = useCallback(
    async (webcamId: string, targetDate?: Date | null, page = 0, snapshotId?: string | null) => {
      setLoading(true);
      try {
        // Check if user is registered/premium - for now, registered users get unlimited access
        // const isRegistered = !!user;
        const limit = 100;
        const offset = page * limit;

        // For free users, limit to most recent 100 snapshots
        // For registered users, allow pagination through all history
        const queryParams = new URLSearchParams({
          limit: limit.toString(),
          offset: offset.toString(),
        });

        // If we're looking for a specific snapshot on initial load, add it to the query
        if (snapshotId && page === 0) {
          queryParams.set('snapshotId', snapshotId);
        }

        const response = await fetch(`/api/webcams/${webcamId}/history?${queryParams}`);
        if (response.ok) {
          const data = await response.json();
          const newSnapshots = data.data || [];
          const total = data.total || newSnapshots.length;
          const snapshotPosition = data.snapshotPosition; // Position of requested snapshot in total list

          setTotalAvailableSnapshots(total);
          setHasMoreSnapshots(offset + newSnapshots.length < total);

          if (page === 0) {
            setSnapshots(newSnapshots);
          } else {
            // Append to existing snapshots for pagination
            setSnapshots((prev) => [...prev, ...newSnapshots]);
          }

          // Priority 1: If we have a specific snapshot ID with position info
          if (snapshotId && snapshotPosition !== null && snapshotPosition !== undefined) {
            // Check if snapshot is in current loaded range
            const targetIndex = newSnapshots.findIndex((s: Snapshot) => s.id === snapshotId);

            if (targetIndex !== -1) {
              // Snapshot found in current page
              setCurrentSnapshotIndex(targetIndex);
              setTargetSnapshotId(null); // Clear after found
              return;
            } else if (snapshotPosition >= limit) {
              // Snapshot is beyond first page - load more pages
              // Note: We load regardless of user status to show the shared snapshot
              const pagesNeeded = Math.ceil((snapshotPosition + 1) / limit);

              // Load all pages up to the one containing the snapshot
              const pagesToLoad = [];
              for (let p = 1; p < pagesNeeded; p++) {
                pagesToLoad.push(
                  fetch(`/api/webcams/${webcamId}/history?limit=${limit}&offset=${p * limit}`)
                    .then((r) => r.json())
                    .then((d) => d.data || [])
                );
              }

              const additionalPages = await Promise.all(pagesToLoad);
              const allSnapshots = [newSnapshots, ...additionalPages].flat();

              setSnapshots(allSnapshots);
              setCurrentPage(pagesNeeded - 1);

              // Update hasMoreSnapshots based on total
              setHasMoreSnapshots(allSnapshots.length < total);

              // Find snapshot in combined list
              const finalIndex = allSnapshots.findIndex((s: Snapshot) => s.id === snapshotId);
              if (finalIndex !== -1) {
                setCurrentSnapshotIndex(finalIndex);
              }

              setTargetSnapshotId(null);
              return;
            }
          }

          // Fallback: Try to find snapshot in current page
          if (snapshotId && newSnapshots.length > 0) {
            const targetIndex = newSnapshots.findIndex((s: Snapshot) => s.id === snapshotId);
            if (targetIndex !== -1) {
              setCurrentSnapshotIndex(targetIndex);
              setTargetSnapshotId(null);
              return;
            }
          }

          // Priority 2: If we have a target date, find the closest snapshot
          if (targetDate && newSnapshots.length > 0) {
            const closestIndex = findClosestSnapshotIndex(newSnapshots, targetDate);
            setCurrentSnapshotIndex(closestIndex);
          } else if (page === 0 && !snapshotId) {
            setCurrentSnapshotIndex(0);
          }
        }
      } catch (error) {
        console.error('Failed to fetch snapshots:', error);
        setSnapshots([]);
      } finally {
        setLoading(false);
      }
    },
    [findClosestSnapshotIndex, user]
  );

  // Load snapshots when webcam changes
  useEffect(() => {
    if (isOpen && currentWebcam) {
      // Only load if we haven't loaded for this webcam yet, or if the webcam changed
      const webcamKey = `${currentWebcam.id}-${targetSnapshotId || ''}`;
      if (!hasLoadedInitialSnapshots.current || hasLoadedInitialSnapshots.current !== webcamKey) {
        hasLoadedInitialSnapshots.current = webcamKey;
        setCurrentPage(0);
        fetchSnapshots(currentWebcam.id, targetTimestamp, 0, targetSnapshotId);
        setZoom(1);
        setPosition({ x: 0, y: 0 });
        // Clear target timestamp after using it
        setTargetTimestamp(null);
      }
    }
  }, [isOpen, currentWebcam, fetchSnapshots, targetTimestamp, targetSnapshotId]);

  // Load more snapshots when user reaches near the end
  const loadMoreSnapshots = useCallback(() => {
    if (!loading && hasMoreSnapshots && user) {
      const nextPage = currentPage + 1;
      setCurrentPage(nextPage);
      fetchSnapshots(currentWebcam.id, null, nextPage);
    }
  }, [loading, hasMoreSnapshots, currentPage, fetchSnapshots, currentWebcam.id, user]);

  // Update URL when webcam or snapshot changes
  useEffect(() => {
    if (!isOpen || !currentWebcam) return;

    // Don't update URL during initial snapshot load from URL parameter
    if (initialSnapshotId && !hasInitializedSnapshot.current) {
      // Check if we've found and positioned the initial snapshot
      if (snapshots.length > 0 && snapshots[currentSnapshotIndex]?.id === initialSnapshotId) {
        hasInitializedSnapshot.current = true;
      }
      // Skip URL update until initialization is complete
      return;
    }

    const currentSnapshot = snapshots[currentSnapshotIndex];
    if (currentSnapshot) {
      const newUrl = `/webcam/${currentWebcam.id}?snapshot=${currentSnapshot.id}`;
      // Update URL without reloading the page
      window.history.replaceState(null, '', newUrl);
    } else {
      // If no snapshot yet, just update to webcam URL
      const newUrl = `/webcam/${currentWebcam.id}`;
      window.history.replaceState(null, '', newUrl);
    }
  }, [isOpen, currentWebcam, snapshots, currentSnapshotIndex, initialSnapshotId]);

  // Track webcam view when opened or changed
  useEffect(() => {
    if (isOpen && currentWebcam && snapshots.length > 0) {
      const currentSnapshot = snapshots[currentSnapshotIndex];
      if (currentSnapshot) {
        trackWebcamView({
          webcam_id: currentWebcam.id,
          webcam_name: currentWebcam.name,
          snapshot_timestamp: (
            currentSnapshot.detectedDatetime || currentSnapshot.capturedAt
          ).toString(),
          snapshot_position: currentSnapshotIndex,
          total_snapshots: snapshots.length,
        });
      }
    }
  }, [isOpen, currentWebcam, snapshots, currentSnapshotIndex]);

  // Handle keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'Escape':
          onClose();
          break;
        case 'ArrowLeft':
          handlePreviousSnapshot();
          trackKeyboardNavigation({
            key: 'ArrowLeft',
            action: 'previous_snapshot',
            webcam_id: currentWebcam.id,
            webcam_name: currentWebcam.name,
          });
          break;
        case 'ArrowRight':
          handleNextSnapshot();
          trackKeyboardNavigation({
            key: 'ArrowRight',
            action: 'next_snapshot',
            webcam_id: currentWebcam.id,
            webcam_name: currentWebcam.name,
          });
          break;
        case 'ArrowUp':
          handlePreviousWebcam();
          trackKeyboardNavigation({
            key: 'ArrowUp',
            action: 'previous_webcam',
            webcam_id: currentWebcam.id,
            webcam_name: currentWebcam.name,
          });
          break;
        case 'ArrowDown':
          handleNextWebcam();
          trackKeyboardNavigation({
            key: 'ArrowDown',
            action: 'next_webcam',
            webcam_id: currentWebcam.id,
            webcam_name: currentWebcam.name,
          });
          break;
        case '+':
        case '=':
          setZoom((z) => {
            const newZoom = Math.min(z + 0.5, 5);
            trackZoomChange({
              action: 'zoom_in',
              webcam_id: currentWebcam.id,
              webcam_name: currentWebcam.name,
              new_zoom_level: newZoom,
            });
            return newZoom;
          });
          break;
        case '-':
          setZoom((z) => {
            const newZoom = Math.max(z - 0.5, 1);
            trackZoomChange({
              action: 'zoom_out',
              webcam_id: currentWebcam.id,
              webcam_name: currentWebcam.name,
              new_zoom_level: newZoom,
            });
            return newZoom;
          });
          break;
        case '0':
          setZoom(1);
          setPosition({ x: 0, y: 0 });
          trackZoomChange({
            action: 'zoom_reset',
            webcam_id: currentWebcam.id,
            webcam_name: currentWebcam.name,
            new_zoom_level: 1,
          });
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, currentSnapshotIndex, snapshots.length, currentWebcam, allWebcams]);

  // Touch handlers for swipe gestures and pinch-to-zoom
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      // Pinch to zoom
      const touch1 = e.touches[0];
      const touch2 = e.touches[1];
      const distance = Math.hypot(touch1.clientX - touch2.clientX, touch1.clientY - touch2.clientY);
      initialDistance.current = distance;
      lastZoom.current = zoom;
    } else if (e.touches.length === 1) {
      touchStartY.current = e.touches[0].clientY;
      touchStartX.current = e.touches[0].clientX;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      // Pinch to zoom
      const touch1 = e.touches[0];
      const touch2 = e.touches[1];
      const distance = Math.hypot(touch1.clientX - touch2.clientX, touch1.clientY - touch2.clientY);
      const scale = distance / initialDistance.current;
      const newZoom = Math.min(Math.max(lastZoom.current * scale, 1), 5);
      setZoom(newZoom);
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (e.changedTouches.length === 1 && zoom === 1) {
      const touchEndY = e.changedTouches[0].clientY;
      const touchEndX = e.changedTouches[0].clientX;
      const deltaY = touchStartY.current - touchEndY;
      const deltaX = touchStartX.current - touchEndX;

      // Vertical swipe for changing webcams
      if (Math.abs(deltaY) > Math.abs(deltaX) && Math.abs(deltaY) > 50) {
        if (deltaY > 0) {
          handleNextWebcam();
          trackTouchGesture('swipe_left', currentWebcam.id, currentWebcam.name);
        } else {
          handlePreviousWebcam();
          trackTouchGesture('swipe_right', currentWebcam.id, currentWebcam.name);
        }
      }
      // Horizontal swipe for timeline
      else if (Math.abs(deltaX) > 50) {
        if (deltaX > 0) {
          handleNextSnapshot();
          trackTouchGesture('swipe_left', currentWebcam.id, currentWebcam.name);
        } else {
          handlePreviousSnapshot();
          trackTouchGesture('swipe_right', currentWebcam.id, currentWebcam.name);
        }
      }
    }
  };

  // Mouse wheel zoom
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.2 : 0.2;
    setZoom((z) => {
      const newZoom = Math.min(Math.max(z + delta, 1), 5);
      if (Math.abs(newZoom - z) > 0.01) {
        trackZoomChange({
          action: delta > 0 ? 'zoom_in' : 'zoom_out',
          webcam_id: currentWebcam.id,
          webcam_name: currentWebcam.name,
          new_zoom_level: newZoom,
        });
      }
      return newZoom;
    });
  };

  // Drag to pan when zoomed
  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoom > 1) {
      setIsDragging(true);
      setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging && zoom > 1) {
      setPosition({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
    }
  };

  const handleMouseUp = () => {
    if (isDragging && zoom > 1) {
      trackPanInteraction({
        webcam_id: currentWebcam.id,
        webcam_name: currentWebcam.name,
        zoom_level: zoom,
      });
    }
    setIsDragging(false);
  };

  const handlePreviousSnapshot = () => {
    setCurrentSnapshotIndex((prev) => {
      if (prev > 0) {
        const newIndex = prev - 1;
        const snapshot = snapshots[newIndex];
        if (snapshot) {
          trackSnapshotNavigate({
            direction: 'previous',
            webcam_id: currentWebcam.id,
            webcam_name: currentWebcam.name,
            snapshot_timestamp: (snapshot.detectedDatetime || snapshot.capturedAt).toString(),
            new_position: newIndex,
            total_snapshots: snapshots.length,
          });
        }
        return newIndex;
      }
      return prev;
    });
  };

  const handleNextSnapshot = () => {
    setCurrentSnapshotIndex((prev) => {
      if (prev < snapshots.length - 1) {
        const newIndex = prev + 1;
        const snapshot = snapshots[newIndex];
        if (snapshot) {
          trackSnapshotNavigate({
            direction: 'next',
            webcam_id: currentWebcam.id,
            webcam_name: currentWebcam.name,
            snapshot_timestamp: (snapshot.detectedDatetime || snapshot.capturedAt).toString(),
            new_position: newIndex,
            total_snapshots: snapshots.length,
          });
        }

        // Auto-load more snapshots when approaching the end (10 snapshots before end)
        if (newIndex >= snapshots.length - 10 && hasMoreSnapshots && !loading) {
          loadMoreSnapshots();
        }

        return newIndex;
      }
      return prev;
    });
  };

  const handlePreviousWebcam = () => {
    const currentIndex = allWebcams.findIndex((w) => w.id === currentWebcam.id);
    if (currentIndex > 0) {
      const newWebcam = allWebcams[currentIndex - 1];
      trackWebcamSwitch({
        direction: 'previous',
        from_webcam_id: currentWebcam.id,
        to_webcam_id: newWebcam.id,
        to_webcam_name: newWebcam.name,
      });
      // Save current snapshot timestamp to find closest match in next webcam
      const currentSnapshot = snapshots[currentSnapshotIndex] || currentWebcam.snapshots?.[0];
      if (currentSnapshot) {
        setTargetTimestamp(new Date(currentSnapshot.capturedAt));
      }
      setCurrentWebcam(newWebcam);
    }
  };

  const handleNextWebcam = () => {
    const currentIndex = allWebcams.findIndex((w) => w.id === currentWebcam.id);
    if (currentIndex < allWebcams.length - 1) {
      const newWebcam = allWebcams[currentIndex + 1];
      trackWebcamSwitch({
        direction: 'next',
        from_webcam_id: currentWebcam.id,
        to_webcam_id: newWebcam.id,
        to_webcam_name: newWebcam.name,
      });
      // Save current snapshot timestamp to find closest match in next webcam
      const currentSnapshot = snapshots[currentSnapshotIndex] || currentWebcam.snapshots?.[0];
      if (currentSnapshot) {
        setTargetTimestamp(new Date(currentSnapshot.capturedAt));
      }
      setCurrentWebcam(newWebcam);
    }
  };

  const resetZoom = () => {
    setZoom(1);
    setPosition({ x: 0, y: 0 });
    trackZoomChange({
      action: 'zoom_reset',
      webcam_id: currentWebcam.id,
      webcam_name: currentWebcam.name,
      new_zoom_level: 1,
    });
  };

  const shareSnapshot = async () => {
    if (!currentSnapshot) return;

    const shareUrl = `${window.location.origin}/webcam/${currentWebcam.id}?snapshot=${currentSnapshot.id}`;
    const shareText = `${currentWebcam.name} - ${
      currentSnapshot.detectedDatetime
        ? new Date(currentSnapshot.detectedDatetime).toLocaleString('es-ES')
        : new Date(currentSnapshot.capturedAt).toLocaleString('es-ES')
    }`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: shareText,
          text: `Mira esta imagen de ${currentWebcam.name}`,
          url: shareUrl,
        });
      } catch {
        // User cancelled or share failed, fallback to copy
        copyToClipboard(shareUrl);
      }
    } else {
      copyToClipboard(shareUrl);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      alert('Enlace copiado al portapapeles');
    });
  };

  if (!isOpen) return null;

  const currentSnapshot = snapshots[currentSnapshotIndex] || currentWebcam.snapshots?.[0];
  const imageUrl = currentSnapshot?.s3Url || '/placeholder.png';

  const currentWebcamIndex = allWebcams.findIndex((w) => w.id === currentWebcam.id);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/95 backdrop-blur-sm">
      {/* Preload critical images with high priority */}
      <ImagePreload urls={priorityPreloadUrls} priority="high" />

      {/* Header */}
      <div className="glass-dark flex items-center justify-between p-4">
        <div className="flex-1">
          <h2 className="text-xl font-bold text-white">{currentWebcam.name}</h2>
          <p className="text-sm text-gray-400">
            Cámara {currentWebcamIndex + 1} de {allWebcams.length}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Share Button */}
          <button
            onClick={shareSnapshot}
            className="rounded-md bg-white/10 p-2 text-white transition-colors hover:bg-white/20"
            title="Compartir fotograma"
            aria-label="Share snapshot"
          >
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
              />
            </svg>
          </button>

          {/* Zoom Controls */}
          <div className="flex items-center gap-2 rounded-md bg-white/10 px-3 py-1">
            <button
              onClick={() =>
                setZoom((z) => {
                  const newZoom = Math.max(z - 0.5, 1);
                  trackZoomChange({
                    action: 'zoom_out',
                    webcam_id: currentWebcam.id,
                    webcam_name: currentWebcam.name,
                    new_zoom_level: newZoom,
                  });
                  return newZoom;
                })
              }
              className="text-white hover:text-purple-400"
              disabled={zoom <= 1}
            >
              −
            </button>
            <span className="text-sm text-white">{Math.round(zoom * 100)}%</span>
            <button
              onClick={() =>
                setZoom((z) => {
                  const newZoom = Math.min(z + 0.5, 5);
                  trackZoomChange({
                    action: 'zoom_in',
                    webcam_id: currentWebcam.id,
                    webcam_name: currentWebcam.name,
                    new_zoom_level: newZoom,
                  });
                  return newZoom;
                })
              }
              className="text-white hover:text-purple-400"
              disabled={zoom >= 5}
            >
              +
            </button>
            {zoom > 1 && (
              <button
                onClick={resetZoom}
                className="ml-2 text-xs text-purple-400 hover:text-purple-300"
              >
                Reset
              </button>
            )}
          </div>

          {/* Close Button */}
          <button
            onClick={onClose}
            className="rounded-md bg-white/10 p-2 text-white transition-colors hover:bg-white/20"
            aria-label="Close"
          >
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Main Image */}
      <div className="relative flex-1 overflow-hidden">
        {loading ? (
          <div className="flex h-full items-center justify-center">
            <div className="text-white">Cargando...</div>
          </div>
        ) : (
          <div
            ref={imageRef}
            className="flex h-full w-full items-center justify-center p-4"
            onWheel={handleWheel}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            style={{ cursor: zoom > 1 ? (isDragging ? 'grabbing' : 'grab') : 'default' }}
          >
            <div
              style={{
                transform: `scale(${zoom}) translate(${position.x / zoom}px, ${position.y / zoom}px)`,
                transition: isDragging ? 'none' : 'transform 0.2s ease-out',
                maxHeight: '100%',
                maxWidth: '100%',
              }}
              className="relative flex h-full w-full items-center justify-center"
            >
              <Image
                src={imageUrl}
                alt={currentWebcam.name}
                fill
                className="object-contain"
                unoptimized
                priority
              />
            </div>
          </div>
        )}

        {/* Navigation buttons for webcams */}
        {currentWebcamIndex > 0 && (
          <button
            onClick={handlePreviousWebcam}
            className="absolute left-4 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-3 text-white backdrop-blur-sm transition-colors hover:bg-black/70"
            title="Cámara anterior (↑)"
          >
            <svg
              className="h-6 w-6 rotate-90"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </button>
        )}

        {currentWebcamIndex < allWebcams.length - 1 && (
          <button
            onClick={handleNextWebcam}
            className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-3 text-white backdrop-blur-sm transition-colors hover:bg-black/70"
            title="Siguiente cámara (↓)"
          >
            <svg
              className="h-6 w-6 -rotate-90"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </button>
        )}

        {/* Info overlay - Subtle corner badge */}
        <div className="absolute right-4 top-4 rounded-lg bg-black/60 px-3 py-2 backdrop-blur-sm">
          <p className="text-sm font-medium text-white">
            {currentSnapshot?.detectedDatetime
              ? new Date(currentSnapshot.detectedDatetime).toLocaleString('es-ES', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                })
              : new Date(currentSnapshot?.capturedAt || '').toLocaleString('es-ES', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                })}
          </p>
        </div>

        {/* Sponsor Attribution Overlay */}
        {(currentWebcam.sponsorName || currentWebcam.sponsorUrl) && (
          <div className="absolute bottom-4 left-4 rounded-lg border border-purple-500/50 bg-black/70 px-4 py-2 backdrop-blur-sm">
            <div className="flex items-center gap-2">
              <span className="text-xs text-purple-300">Patrocinado por:</span>
              {currentWebcam.sponsorUrl ? (
                <a
                  href={currentWebcam.sponsorUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    e.stopPropagation();
                    trackSponsorClick({
                      webcam_id: currentWebcam.id,
                      webcam_name: currentWebcam.name,
                      sponsor_name: currentWebcam.sponsorName || 'Unknown',
                      sponsor_url: currentWebcam.sponsorUrl || '',
                    });
                  }}
                  className="text-sm font-semibold text-purple-200 hover:text-purple-100 hover:underline"
                >
                  {currentWebcam.sponsorName || currentWebcam.sponsorUrl}
                </a>
              ) : (
                <span className="text-sm font-semibold text-purple-200">
                  {currentWebcam.sponsorName}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Timeline */}
      {snapshots.length > 1 && (
        <div className="glass-dark p-4">
          <div className="mx-auto max-w-4xl">
            <div className="mb-2 flex items-center justify-between">
              <button
                onClick={handlePreviousSnapshot}
                disabled={currentSnapshotIndex === 0}
                className="rounded-md bg-white/10 px-3 py-1 text-sm text-white transition-colors hover:bg-white/20 disabled:opacity-50"
              >
                ← Anterior
              </button>
              <div className="text-center">
                <span className="text-sm text-white">
                  {currentSnapshotIndex + 1} / {snapshots.length}
                </span>
                {totalAvailableSnapshots > snapshots.length && (
                  <p className="text-xs text-gray-400">
                    {user
                      ? `(${totalAvailableSnapshots} total disponibles)`
                      : '(Regístrate para ver más)'}
                  </p>
                )}
                {!user && totalAvailableSnapshots > 100 && (
                  <p className="text-xs text-yellow-400">Mostrando últimas 100 imágenes</p>
                )}
              </div>
              <button
                onClick={handleNextSnapshot}
                disabled={currentSnapshotIndex === snapshots.length - 1}
                className="rounded-md bg-white/10 px-3 py-1 text-sm text-white transition-colors hover:bg-white/20 disabled:opacity-50"
              >
                Siguiente →
              </button>
            </div>

            <input
              type="range"
              min="0"
              max={snapshots.length - 1}
              value={currentSnapshotIndex}
              onChange={(e) => {
                const newIndex = parseInt(e.target.value);
                const snapshot = snapshots[newIndex];
                if (snapshot) {
                  trackSnapshotNavigate({
                    direction: newIndex > currentSnapshotIndex ? 'next' : 'previous',
                    webcam_id: currentWebcam.id,
                    webcam_name: currentWebcam.name,
                    snapshot_timestamp: (
                      snapshot.detectedDatetime || snapshot.capturedAt
                    ).toString(),
                    new_position: newIndex,
                    total_snapshots: snapshots.length,
                  });
                }
                setCurrentSnapshotIndex(newIndex);

                // Auto-load more snapshots when slider approaches the end
                if (newIndex >= snapshots.length - 10 && hasMoreSnapshots && !loading) {
                  loadMoreSnapshots();
                }
              }}
              className="w-full cursor-pointer"
              style={{
                background: `linear-gradient(to right, #9333ea 0%, #9333ea ${(currentSnapshotIndex / (snapshots.length - 1)) * 100}%, rgba(255,255,255,0.2) ${(currentSnapshotIndex / (snapshots.length - 1)) * 100}%, rgba(255,255,255,0.2) 100%)`,
              }}
            />

            <div className="mt-2 flex justify-between text-xs text-gray-400">
              <span>
                {snapshots[0] && new Date(snapshots[0].capturedAt).toLocaleString('es-ES')}
              </span>
              <span>
                {snapshots[snapshots.length - 1] &&
                  new Date(snapshots[snapshots.length - 1].capturedAt).toLocaleString('es-ES')}
              </span>
            </div>

            {loading && hasMoreSnapshots && (
              <div className="mt-2 text-center text-xs text-purple-400">
                Cargando más imágenes...
              </div>
            )}
          </div>
        </div>
      )}

      {/* Instructions */}
      <div className="glass-dark border-t border-white/10 p-2 text-center text-xs text-gray-400">
        <span className="hidden md:inline">
          Teclado: ← → timeline | ↑ ↓ cambiar cámara | + − zoom | 0 reset | ESC cerrar
        </span>
        <span className="md:hidden">
          Desliza: ← → timeline | ↑ ↓ cambiar cámara | Pellizca para zoom
        </span>
      </div>
    </div>
  );
}
