'use client';

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix for default marker icons involved in Next.js
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const iconDefault = L.Icon.Default as any;
if (typeof window !== 'undefined') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    delete (L.Icon.Default.prototype as any)._getIconUrl;

    L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon-2x.png',
        iconUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-shadow.png',
    });
}

interface LocationPickerProps {
    initialLatitude?: number | null;
    initialLongitude?: number | null;
    onLocationSelect: (lat: number, lng: number) => void;
    onClose: () => void;
}

const DEFAULT_CENTER: [number, number] = [40.4168, -3.7038]; // Madrid, Spain
const DEFAULT_ZOOM = 6;

export function LocationPicker({
    initialLatitude,
    initialLongitude,
    onLocationSelect,
    onClose,
}: LocationPickerProps) {
    const mapContainerRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<L.Map | null>(null);
    const markerRef = useRef<L.Marker | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [isSearching, setIsSearching] = useState(false);
    const [selectedLocation, setSelectedLocation] = useState<{ lat: number; lng: number } | null>(
        initialLatitude && initialLongitude
            ? { lat: initialLatitude, lng: initialLongitude }
            : null
    );

    // Initialize map
    useEffect(() => {
        if (!mapContainerRef.current || mapRef.current) return;

        const startCenter: [number, number] =
            initialLatitude && initialLongitude
                ? [initialLatitude, initialLongitude]
                : DEFAULT_CENTER;

        const startZoom = initialLatitude && initialLongitude ? 13 : DEFAULT_ZOOM;

        const mapInstance = L.map(mapContainerRef.current, {
            center: startCenter,
            zoom: startZoom,
        });

        // Add tile layer
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap contributors',
        }).addTo(mapInstance);

        // Add initial marker if exists
        if (initialLatitude && initialLongitude) {
            const marker = L.marker([initialLatitude, initialLongitude], {
                draggable: true,
            }).addTo(mapInstance);

            marker.on('dragend', (event) => {
                const marker = event.target;
                const position = marker.getLatLng();
                setSelectedLocation({ lat: position.lat, lng: position.lng });
            });

            markerRef.current = marker;
        }

        // Map click handler
        mapInstance.on('click', (e: L.LeafletMouseEvent) => {
            const { lat, lng } = e.latlng;
            setSelectedLocation({ lat, lng });

            if (markerRef.current) {
                markerRef.current.setLatLng([lat, lng]);
            } else {
                const marker = L.marker([lat, lng], { draggable: true }).addTo(mapInstance);
                marker.on('dragend', (event) => {
                    const marker = event.target;
                    const position = marker.getLatLng();
                    setSelectedLocation({ lat: position.lat, lng: position.lng });
                });
                markerRef.current = marker;
            }
        });

        mapRef.current = mapInstance;

        // Invalidate size to ensure rendering
        setTimeout(() => mapInstance.invalidateSize(), 100);

        return () => {
            if (mapRef.current) {
                mapRef.current.remove();
                mapRef.current = null;
            }
        };
    }, []); // Run once on mount

    const handleSearch = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!searchQuery.trim()) return;

        setIsSearching(true);
        try {
            const response = await fetch(
                `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
                    searchQuery
                )}`
            );
            const data = await response.json();

            if (data && data.length > 0) {
                const { lat, lon } = data[0];
                const newLat = parseFloat(lat);
                const newLng = parseFloat(lon);

                if (mapRef.current) {
                    mapRef.current.setView([newLat, newLng], 13);

                    setSelectedLocation({ lat: newLat, lng: newLng });

                    if (markerRef.current) {
                        markerRef.current.setLatLng([newLat, newLng]);
                    } else {
                        const marker = L.marker([newLat, newLng], { draggable: true }).addTo(mapRef.current);
                        marker.on('dragend', (event) => {
                            const marker = event.target;
                            const position = marker.getLatLng();
                            setSelectedLocation({ lat: position.lat, lng: position.lng });
                        });
                        markerRef.current = marker;
                    }
                }
            }
        } catch (error) {
            console.error('Search failed:', error);
        } finally {
            setIsSearching(false);
        }
    };

    const handleConfirm = () => {
        if (selectedLocation) {
            onLocationSelect(selectedLocation.lat, selectedLocation.lng);
            onClose();
        }
    };

    return (
        <div className="flex h-full flex-col">
            <div className="flex gap-2 p-2">
                <form onSubmit={handleSearch} className="flex w-full gap-2">
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Buscar ciudad, calle, lugar..."
                        className="flex-1 rounded-lg border border-gray-300 bg-white px-4 py-2 text-black focus:border-purple-500 focus:outline-none"
                    />
                    <button
                        type="submit"
                        disabled={isSearching}
                        className="rounded-lg bg-purple-600 px-4 py-2 font-medium text-white hover:bg-purple-700 disabled:opacity-50"
                    >
                        {isSearching ? '...' : 'Buscar'}
                    </button>
                </form>
            </div>

            <div className="relative flex-1 bg-gray-100">
                <div ref={mapContainerRef} className="absolute inset-0 z-0" />
            </div>

            <div className="bg-gray-900 p-4 text-white">
                <div className="flex items-center justify-between">
                    <div className="text-sm text-gray-300">
                        {selectedLocation
                            ? `Seleccionado: ${selectedLocation.lat.toFixed(6)}, ${selectedLocation.lng.toFixed(6)}`
                            : 'Haz clic en el mapa para seleccionar una ubicación'}
                    </div>
                    <div className="flex gap-3">
                        <button
                            onClick={onClose}
                            className="rounded-lg bg-gray-700 px-4 py-2 hover:bg-gray-600"
                        >
                            Cancelar
                        </button>
                        <button
                            onClick={handleConfirm}
                            disabled={!selectedLocation}
                            className="rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 px-6 py-2 font-medium hover:from-purple-700 hover:to-pink-700 disabled:opacity-50"
                        >
                            Confirmar
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
