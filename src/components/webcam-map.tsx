'use client';

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { MapPoint, WebcamWithLatestSnapshot } from '@/lib/types/webcam';

interface WebcamMapProps {
  onWebcamSelect?: (webcamId: string) => void;
  onWebcamClick?: (webcam: WebcamWithLatestSnapshot) => void;
  selectedWebcamIds?: string[];
  initialCenter?: [number, number];
  initialZoom?: number;
  className?: string;
  /** When true, clicking a marker toggles selection instead of opening popup */
  selectionMode?: boolean;
  /** Callback for toggling selection in selection mode */
  onToggleSelection?: (
    webcamId: string,
    webcamData: { name: string; latitude: number; longitude: number }
  ) => void;
  /** Programmatically center the map on these coordinates */
  centerTarget?: { lat: number; lng: number; zoom?: number } | null;
}

const DEFAULT_CENTER: [number, number] = [40.4168, -3.7038]; // Madrid, Spain
const DEFAULT_ZOOM = 6;

/**
 * Interactive map with clustered webcam markers
 * Uses Leaflet with server-side clustering via Supercluster
 */
export function WebcamMap({
  onWebcamSelect,
  onWebcamClick,
  selectedWebcamIds = [],
  initialCenter = DEFAULT_CENTER,
  initialZoom = DEFAULT_ZOOM,
  className = '',
  selectionMode = false,
  onToggleSelection,
  centerTarget,
}: WebcamMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const [map, setMap] = useState<L.Map | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Initialize map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    // Create map instance
    const mapInstance = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: initialZoom,
      zoomControl: true,
    });

    // Add tile layer (OpenStreetMap)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(mapInstance);

    // Create markers layer group
    const markersLayer = L.layerGroup().addTo(mapInstance);

    mapRef.current = mapInstance;
    markersLayerRef.current = markersLayer;
    setMap(mapInstance);

    setLoading(false);

    // Invalidate size after a short delay to ensure container is properly sized
    setTimeout(() => {
      // Check if map still exists before operating on it
      if (mapInstance && mapRef.current === mapInstance) {
        mapInstance.invalidateSize();
      }
    }, 100);

    return () => {
      // Cleanup
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      markersLayerRef.current = null;
      setMap(null);
    };
  }, [initialCenter, initialZoom]);

  // Center map when centerTarget changes
  useEffect(() => {
    if (!map || !centerTarget) return;

    map.setView([centerTarget.lat, centerTarget.lng], centerTarget.zoom || 14, { animate: true });
  }, [map, centerTarget]);

  // Fetch and update markers when map moves
  useEffect(() => {
    if (!map || !markersLayerRef.current) return;

    const markersLayer = markersLayerRef.current;
    let abortController = new AbortController();

    const updateMarkers = async () => {
      // Cancel previous request
      abortController.abort();
      abortController = new AbortController();
      const signal = abortController.signal;

      try {
        // Wait for map to be ready
        await new Promise<void>((resolve) => {
          if (map) {
            map.whenReady(() => resolve());
          } else {
            resolve();
          }
        });

        // Safety check: ensure map is still valid and not destroyed
        // Checking getContainer() is a good way to verify if map is still attached/valid
        if (!map || !map.getContainer() || !mapRef.current) return;

        const bounds = map.getBounds();
        const zoom = Math.floor(map.getZoom());

        // Build API URL
        const bbox = `${bounds.getWest()},${bounds.getSouth()},${bounds.getEast()},${bounds.getNorth()}`;
        const url = `/api/webcams/geoclusters?bbox=${bbox}&zoom=${zoom}`;

        const response = await fetch(url, { signal });
        if (!response.ok) throw new Error('Failed to load webcam locations');

        const data = await response.json();

        if (signal.aborted) return; // Don't update if aborted

        // Another safety check before updating UI
        if (!map || !map.getContainer() || !markersLayerRef.current) return;

        const points: MapPoint[] = data.clusters;

        // Clear existing markers
        markersLayer.clearLayers();

        // Add new markers
        points.forEach((point) => {
          if (point.type === 'cluster') {
            // Create cluster marker
            const clusterIcon = L.divIcon({
              html: `
                <div class="cluster-marker">
                  <div class="cluster-inner">
                    <span>${point.count}</span>
                  </div>
                </div>
              `,
              className: 'custom-cluster-icon',
              iconSize: [40, 40],
            });

            const marker = L.marker([point.latitude, point.longitude], {
              icon: clusterIcon,
            });

            marker.on('click', () => {
              if (map && map.getContainer() && point.expansionZoom !== undefined) {
                map.setView([point.latitude, point.longitude], point.expansionZoom);
              }
            });

            marker.addTo(markersLayer);
          } else {
            // Create individual webcam marker
            const isSelected = selectedWebcamIds.includes(point.id);
            const isActive = point.webcam.active;

            const webcamIcon = L.divIcon({
              html: `
                <div class="webcam-marker ${isActive ? 'active' : 'inactive'} ${isSelected ? 'selected' : ''}">
                  <div class="webcam-marker-inner">
                    <svg class="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                      <circle cx="12" cy="13" r="4"/>
                    </svg>
                  </div>
                </div>
              `,
              className: 'custom-webcam-icon',
              iconSize: [30, 30],
            });

            const marker = L.marker([point.latitude, point.longitude], {
              icon: webcamIcon,
            });

            // Format captured date
            const capturedAt = point.webcam.capturedAt
              ? new Date(point.webcam.capturedAt).toLocaleString(undefined, {
                  dateStyle: 'short',
                  timeStyle: 'short',
                })
              : 'Sin datos';

            // Popup with webcam info - mimics the grid card style
            const popupContent = `
              <div class="webcam-popup" style="min-width: 220px;">
                <div class="flex items-center justify-between mb-2">
                  <h3 class="font-semibold text-sm text-white truncate flex-1 mr-2">${point.webcam.name}</h3>
                  <span class="text-xs px-2 py-0.5 rounded-full whitespace-nowrap ${isActive ? 'bg-green-500/20 text-green-400' : 'bg-gray-500/20 text-gray-400'}">
                    ${isActive ? 'Activa' : 'Inactiva'}
                  </span>
                </div>
                <a href="/webcam/${point.id}" class="webcam-popup-image-link block relative rounded overflow-hidden mb-2">
                  ${
                    point.webcam.thumbnailUrl
                      ? `<img src="${point.webcam.thumbnailUrl}" alt="${point.webcam.name}" class="w-full h-32 object-cover" />`
                      : '<div class="w-full h-32 bg-gray-700 flex items-center justify-center text-gray-400 text-xs">Sin imagen</div>'
                  }
                  <div class="webcam-popup-overlay">
                    <svg class="w-10 h-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v6m3-3H7" />
                    </svg>
                  </div>
                </a>
                <div class="text-xs text-gray-300">
                  📅 ${capturedAt}
                </div>
              </div>
            `;

            // Only bind popup if not in selection mode
            if (!selectionMode) {
              marker.bindPopup(popupContent, {
                maxWidth: 250,
                className: 'webcam-popup-container',
              });
            }

            marker.on('click', () => {
              if (selectionMode && onToggleSelection) {
                // In selection mode, toggle selection without opening popup
                onToggleSelection(point.id, {
                  name: point.webcam.name,
                  latitude: point.latitude,
                  longitude: point.longitude,
                });
              } else if (onWebcamSelect) {
                onWebcamSelect(point.id);
              }
            });

            marker.addTo(markersLayer);
          }
        });

        setError(null);
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
        console.error('Error loading map data:', err);
        // Only set error if component is still mounted
        if (map && map.getContainer()) {
          setError(err instanceof Error ? err.message : 'Error loading map data');
        }
      }
    };

    // Initial load
    updateMarkers();

    // Update on map move
    map.on('moveend', updateMarkers);
    map.on('zoomend', updateMarkers);

    return () => {
      // Cleanup listeners safely
      if (map) {
        map.off('moveend', updateMarkers);
        map.off('zoomend', updateMarkers);
      }
      abortController.abort();
    };
  }, [map, onWebcamSelect, onWebcamClick, selectedWebcamIds, selectionMode, onToggleSelection]);

  return (
    <div className={`relative ${className}`}>
      <div ref={mapContainerRef} className="h-full w-full overflow-hidden rounded-lg" />

      {loading && (
        <div className="glass absolute inset-0 flex items-center justify-center rounded-lg">
          <div className="text-white">Cargando mapa...</div>
        </div>
      )}

      {error && (
        <div className="glass absolute bottom-4 left-4 right-4 rounded-lg p-3">
          <p className="text-sm text-red-400">{error}</p>
        </div>
      )}

      {/* Styles moved to globals.css */}
    </div>
  );
}
