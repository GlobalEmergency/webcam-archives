'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import Image from 'next/image';
import type { Snapshot, WebcamWithLatestSnapshot } from '@/lib/types/webcam';
import { useAdjacentImagePreload } from '@/hooks/useImagePreload';
import { ImagePreload } from './image-preload';
import {
  trackWebcamView,
  trackSnapshotNavigate,
  trackWebcamSwitch,
  trackZoomChange,
  trackPanInteraction,
  trackKeyboardNavigation,
  trackTouchGesture,
} from '@/lib/analytics';

interface WebcamViewerProps {
  isOpen: boolean;
  onClose: () => void;
  initialWebcam: WebcamWithLatestSnapshot;
  allWebcams: WebcamWithLatestSnapshot[];
}

export function WebcamViewer({ isOpen, onClose, initialWebcam, allWebcams }: WebcamViewerProps) {
  const [currentWebcam, setCurrentWebcam] = useState(initialWebcam);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [currentSnapshotIndex, setCurrentSnapshotIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [isDragging, setIsDragging] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [targetTimestamp, setTargetTimestamp] = useState<Date | null>(null);

  const imageRef = useRef<HTMLDivElement>(null);
  const touchStartY = useRef(0);
  const touchStartX = useRef(0);
  const initialDistance = useRef(0);
  const lastZoom = useRef(1);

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

  // Fetch snapshots for current webcam
  const fetchSnapshots = useCallback(
    async (webcamId: string, targetDate?: Date | null) => {
      setLoading(true);
      try {
        const response = await fetch(`/api/webcams/${webcamId}/history?hours=24&limit=100`);
        if (response.ok) {
          const data = await response.json();
          const newSnapshots = data.data || [];
          setSnapshots(newSnapshots);

          // If we have a target date, find the closest snapshot
          if (targetDate && newSnapshots.length > 0) {
            const closestIndex = findClosestSnapshotIndex(newSnapshots, targetDate);
            setCurrentSnapshotIndex(closestIndex);
          } else {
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
    [findClosestSnapshotIndex]
  );

  // Load snapshots when webcam changes
  useEffect(() => {
    if (isOpen && currentWebcam) {
      fetchSnapshots(currentWebcam.id, targetTimestamp);
      setZoom(1);
      setPosition({ x: 0, y: 0 });
      // Clear target timestamp after using it
      setTargetTimestamp(null);
    }
  }, [isOpen, currentWebcam, fetchSnapshots, targetTimestamp]);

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

  if (!isOpen) return null;

  const currentSnapshot = snapshots[currentSnapshotIndex] || currentWebcam.snapshots?.[0];
  const imageUrl = currentSnapshot?.s3Url || '/placeholder.png';
  const detectedTime = currentSnapshot?.detectedDatetime || 'Not detected';
  const capturedAt = currentSnapshot
    ? new Date(currentSnapshot.capturedAt).toLocaleString('es-ES')
    : '--';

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
            className="flex h-full items-center justify-center"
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
              }}
              className="relative h-[80vh] w-full"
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

        {/* Info overlay */}
        <div className="absolute bottom-20 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4">
          <div className="mx-auto max-w-4xl">
            <p className="text-sm text-white">📅 Detectado: {detectedTime}</p>
            <p className="text-xs text-gray-300">Capturado: {capturedAt}</p>
            {snapshots.length > 0 && (
              <p className="text-xs text-gray-400">
                Imagen {currentSnapshotIndex + 1} de {snapshots.length} (últimas 24h)
              </p>
            )}
          </div>
        </div>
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
              <span className="text-sm text-white">
                {currentSnapshotIndex + 1} / {snapshots.length}
              </span>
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
