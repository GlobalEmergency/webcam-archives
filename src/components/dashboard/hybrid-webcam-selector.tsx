'use client';

import { useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { WebcamAutocomplete } from './webcam-autocomplete';
import { GridEditor } from './grid-editor';
import { WebcamWithLatestSnapshot } from '@/lib/types/webcam';
import {
  type DashboardWebcam,
  getImageDimensions,
  calculateOptimalGridSize,
} from '@/lib/utils/grid';

// Dynamic import for map to avoid SSR issues with Leaflet
const WebcamMap = dynamic(() => import('@/components/webcam-map').then((mod) => mod.WebcamMap), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center rounded-lg bg-gray-800/50">
      <div className="text-gray-400">Cargando mapa...</div>
    </div>
  ),
});

interface Webcam {
  id: string;
  name: string;
  snapshots?: Array<{ s3Url: string }>;
  latitude?: number;
  longitude?: number;
}

// Helper to get CloudFront URL from S3 URL
function getSnapshotUrl(snapshots?: Array<{ s3Url: string }>): string | null {
  if (snapshots && snapshots.length > 0) {
    return snapshots[0].s3Url.replace(
      'globalemergency-webcams.s3.eu-west-1.amazonaws.com',
      'd1bpccqwetkigj.cloudfront.net'
    );
  }
  return null;
}

interface HybridWebcamSelectorProps {
  selectedWebcams: DashboardWebcam[];
  availableWebcams: Webcam[];
  onWebcamsChange: (webcams: DashboardWebcam[]) => void;
  onAvailableWebcamsUpdate?: (webcams: Webcam[]) => void;
}

export function HybridWebcamSelector({
  selectedWebcams,
  availableWebcams: availableWebcamsProp,
  onWebcamsChange,
  onAvailableWebcamsUpdate,
}: HybridWebcamSelectorProps) {
  const [centerTarget, setCenterTarget] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
  } | null>(null);

  // Ensure availableWebcams is always an array
  const availableWebcams = Array.isArray(availableWebcamsProp) ? availableWebcamsProp : [];

  const selectedIds = selectedWebcams.map((w) => w.webcamId);

  // Add webcam to selection with optimal grid size based on image aspect ratio
  const handleAddWebcam = useCallback(
    async (webcam: WebcamWithLatestSnapshot) => {
      if (selectedWebcams.some((w) => w.webcamId === webcam.id)) return;

      // Start with default size
      let gridW = 1;
      let gridH = 1;

      // Try to analyze image dimensions for optimal sizing
      const snapshotUrl = getSnapshotUrl(webcam.snapshots);
      if (snapshotUrl) {
        try {
          const { width, height } = await getImageDimensions(snapshotUrl);
          const optimalSize = calculateOptimalGridSize(width, height);
          gridW = optimalSize.w;
          gridH = optimalSize.h;
        } catch {
          // If image analysis fails, use default 1x1
        }
      }

      const newWebcam: DashboardWebcam = {
        webcamId: webcam.id,
        position: selectedWebcams.length,
        gridX: 0,
        gridY: 0,
        gridW,
        gridH,
      };

      onWebcamsChange([...selectedWebcams, newWebcam]);

      // Add to available webcams if not present (for display purposes)
      if (!availableWebcams.some((w) => w.id === webcam.id)) {
        const webcamForList: Webcam = {
          id: webcam.id,
          name: webcam.name,
          snapshots: webcam.snapshots,
          latitude: (webcam as Webcam).latitude,
          longitude: (webcam as Webcam).longitude,
        };
        onAvailableWebcamsUpdate?.([...availableWebcams, webcamForList]);
      }
    },
    [selectedWebcams, availableWebcams, onWebcamsChange, onAvailableWebcamsUpdate]
  );

  // Toggle selection from map click
  const handleMapToggleSelection = useCallback(
    async (webcamId: string, webcamData: { name: string; latitude: number; longitude: number }) => {
      const isSelected = selectedWebcams.some((w) => w.webcamId === webcamId);

      if (isSelected) {
        // Remove from selection
        const updated = selectedWebcams
          .filter((w) => w.webcamId !== webcamId)
          .map((w, i) => ({ ...w, position: i }));
        onWebcamsChange(updated);
      } else {
        // Check if we already have full webcam data
        let existingWebcam = availableWebcams.find((w) => w.id === webcamId);

        // If we don't have full webcam data (with snapshots), fetch it first
        if (!existingWebcam || !existingWebcam.snapshots) {
          try {
            const response = await fetch(`/api/webcams/${webcamId}`);
            if (response.ok) {
              const fullWebcam = await response.json();

              // Update available webcams with full data
              const updatedAvailable = existingWebcam
                ? availableWebcams.map((w) => (w.id === webcamId ? fullWebcam : w))
                : [...availableWebcams, fullWebcam];
              onAvailableWebcamsUpdate?.(updatedAvailable);

              // Use the fetched data for image analysis
              existingWebcam = fullWebcam;
            }
          } catch {
            // Fallback: add basic data if fetch fails
            if (!existingWebcam) {
              const webcamForList: Webcam = {
                id: webcamId,
                name: webcamData.name,
                latitude: webcamData.latitude,
                longitude: webcamData.longitude,
              };
              onAvailableWebcamsUpdate?.([...availableWebcams, webcamForList]);
            }
          }
        }

        // Start with default size
        let gridW = 1;
        let gridH = 1;

        // Try to get optimal size from snapshot (now we should have it)
        const snapshotUrl = getSnapshotUrl(existingWebcam?.snapshots);
        if (snapshotUrl) {
          try {
            const { width, height } = await getImageDimensions(snapshotUrl);
            const optimalSize = calculateOptimalGridSize(width, height);
            gridW = optimalSize.w;
            gridH = optimalSize.h;
          } catch {
            // Use default size if analysis fails
          }
        }

        // Add to selection with optimal size
        const newWebcam: DashboardWebcam = {
          webcamId,
          position: selectedWebcams.length,
          gridX: 0,
          gridY: 0,
          gridW,
          gridH,
        };
        onWebcamsChange([...selectedWebcams, newWebcam]);
      }
    },
    [selectedWebcams, availableWebcams, onWebcamsChange, onAvailableWebcamsUpdate]
  );

  // Center map on coordinates
  const handleCenterMap = useCallback((lat: number, lng: number) => {
    setCenterTarget({ lat, lng, zoom: 14 });
    // Clear after a short delay to allow re-centering on same coords
    setTimeout(() => setCenterTarget(null), 100);
  }, []);

  // Remove webcam from selection
  const handleRemove = useCallback(
    (webcamId: string) => {
      const updated = selectedWebcams
        .filter((w) => w.webcamId !== webcamId)
        .map((w, i) => ({ ...w, position: i }));
      onWebcamsChange(updated);
    },
    [selectedWebcams, onWebcamsChange]
  );

  // Handle layout changes from grid editor
  const handleLayoutChange = useCallback(
    (webcams: DashboardWebcam[]) => {
      onWebcamsChange(webcams);
    },
    [onWebcamsChange]
  );

  return (
    <div className="space-y-4">
      {/* Search Bar - needs higher z-index than map */}
      <div className="relative z-[100]">
        <WebcamAutocomplete
          selectedIds={selectedIds}
          onAddWebcam={handleAddWebcam}
          onCenterMap={handleCenterMap}
        />
      </div>

      {/* Split View: Map (1/3) + Grid Editor (2/3) */}
      <div className="relative z-0 grid gap-4 lg:grid-cols-3">
        {/* Map - 1/3 width on large screens */}
        <div className="overflow-hidden rounded-lg border border-white/10 bg-gray-800/30 lg:col-span-1">
          <div className="h-[500px]">
            <WebcamMap
              selectedWebcamIds={selectedIds}
              selectionMode={true}
              onToggleSelection={handleMapToggleSelection}
              centerTarget={centerTarget}
              className="h-full"
            />
          </div>
          <div className="border-t border-white/10 bg-gray-800/50 px-3 py-2">
            <p className="text-xs text-gray-400">
              Click en los marcadores para seleccionar/deseleccionar cámaras
            </p>
          </div>
        </div>

        {/* Grid Editor - 2/3 width on large screens */}
        <div className="min-h-[540px] overflow-auto rounded-lg border border-white/10 bg-gray-800/30 p-4 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-medium text-gray-300">
              Editor de Grid
              {selectedWebcams.length > 0 && (
                <span className="ml-2 text-gray-500">
                  ({selectedWebcams.length} cámara{selectedWebcams.length !== 1 ? 's' : ''})
                </span>
              )}
            </h3>
            <p className="text-xs text-gray-500">
              Arrastra para mover • Esquinas para redimensionar
            </p>
          </div>
          <GridEditor
            selectedWebcams={selectedWebcams}
            availableWebcams={availableWebcams}
            onLayoutChange={handleLayoutChange}
            onRemove={handleRemove}
          />
        </div>
      </div>
    </div>
  );
}
