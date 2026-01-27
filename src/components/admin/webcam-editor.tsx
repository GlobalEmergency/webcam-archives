'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/auth-context';
import dynamic from 'next/dynamic';

const LocationPicker = dynamic(
  () => import('./location-picker').then((mod) => mod.LocationPicker),
  { ssr: false }
);

interface WebcamEditorProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
  webcam?: {
    id: string;
    externalId?: string | null;
    name: string;
    url: string;
    refreshRate: number;
    sponsorName?: string | null;
    sponsorUrl?: string | null;
    owner?: string | null;
    ownerUrl?: string | null;
    active: boolean;
    timezone?: string;
    ocrEnabled?: boolean;
    latitude?: number | null;
    longitude?: number | null;
  };
}

export function WebcamEditor({ isOpen, onClose, onSave, webcam }: WebcamEditorProps) {
  const { token } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showLocationPicker, setShowLocationPicker] = useState(false);

  // ... (existing state)

  const [formData, setFormData] = useState({
    externalId: webcam?.externalId || '',
    name: webcam?.name || '',
    url: webcam?.url || '',
    refreshRate: webcam?.refreshRate ? webcam.refreshRate / 60 : 15, // Convert to minutes
    sponsorName: webcam?.sponsorName || '',
    sponsorUrl: webcam?.sponsorUrl || '',
    owner: webcam?.owner || '',
    ownerUrl: webcam?.ownerUrl || '',
    active: webcam?.active ?? true,
    timezone: webcam?.timezone || 'Europe/Madrid',
    ocrEnabled: webcam?.ocrEnabled ?? false,
    latitude: webcam?.latitude ?? '',
    longitude: webcam?.longitude ?? '',
  });

  // ... (existing useEffect and handleSubmit)

  const handleLocationSelect = (lat: number, lng: number) => {
    setFormData((prev) => ({
      ...prev,
      latitude: lat,
      longitude: lng,
    }));
    setShowLocationPicker(false);
  };

  // Update form data when webcam prop changes
  useEffect(() => {
    if (webcam) {
      setFormData({
        externalId: webcam.externalId || '',
        name: webcam.name,
        url: webcam.url,
        refreshRate: webcam.refreshRate / 60,
        sponsorName: webcam.sponsorName || '',
        sponsorUrl: webcam.sponsorUrl || '',
        owner: webcam.owner || '',
        ownerUrl: webcam.ownerUrl || '',
        active: webcam.active,
        timezone: webcam.timezone || 'Europe/Madrid',
        ocrEnabled: webcam.ocrEnabled ?? false,
        latitude: webcam.latitude ?? '',
        longitude: webcam.longitude ?? '',
      });
    } else {
      setFormData({
        externalId: '',
        name: '',
        url: '',
        refreshRate: 15,
        sponsorName: '',
        sponsorUrl: '',
        owner: '',
        ownerUrl: '',
        active: true,
        timezone: 'Europe/Madrid',
        ocrEnabled: false,
        latitude: '',
        longitude: '',
      });
    }
  }, [webcam]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const payload = {
        externalId: formData.externalId || null,
        name: formData.name,
        url: formData.url,
        refreshRate: formData.refreshRate * 60, // Convert to seconds
        sponsorName: formData.sponsorName || null,
        sponsorUrl: formData.sponsorUrl || null,
        owner: formData.owner || null,
        ownerUrl: formData.ownerUrl || null,
        active: formData.active,
        timezone: formData.timezone,
        ocrEnabled: formData.ocrEnabled,
        latitude: formData.latitude !== '' ? Number(formData.latitude) : null,
        longitude: formData.longitude !== '' ? Number(formData.longitude) : null,
      };

      const endpoint = webcam ? `/api/webcams/${webcam.id}` : '/api/webcams';

      const method = webcam ? 'PATCH' : 'POST';

      const response = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to save webcam');
      }

      // Track analytics
      if (typeof window !== 'undefined' && (window as any).gtag) {
        (window as any).gtag('event', webcam ? 'webcam_updated' : 'webcam_created', {
          webcam_name: formData.name,
        });
      }

      onSave();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 backdrop-blur-md sm:items-center">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-white/30 bg-gradient-to-br from-purple-900/95 via-purple-800/95 to-indigo-900/95 p-6 shadow-2xl backdrop-blur-xl sm:rounded-2xl">
        <h2 className="mb-6 text-2xl font-bold text-white">
          {webcam ? 'Editar Webcam' : 'Nueva Webcam'}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Name and External ID */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="name" className="mb-1 block text-sm font-medium text-gray-300">
                Nombre <span className="text-red-400">*</span>
              </label>
              <input
                id="name"
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full rounded-lg border border-white/30 bg-white/10 px-4 py-2 text-white placeholder-gray-300 backdrop-blur-sm focus:border-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                placeholder="Ej: Webcam Plaza Mayor"
              />
            </div>
            <div>
              <label htmlFor="externalId" className="mb-1 block text-sm font-medium text-gray-300">
                ID Externo (opcional)
              </label>
              <input
                id="externalId"
                type="text"
                value={formData.externalId}
                onChange={(e) => setFormData({ ...formData, externalId: e.target.value })}
                className="w-full rounded-lg border border-white/30 bg-white/10 px-4 py-2 text-white placeholder-gray-300 backdrop-blur-sm focus:border-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                placeholder="Ej: CAM-001"
              />
            </div>
          </div>

          {/* URL */}
          <div>
            <label htmlFor="url" className="mb-1 block text-sm font-medium text-gray-300">
              URL <span className="text-red-400">*</span>
            </label>
            <input
              id="url"
              type="url"
              required
              value={formData.url}
              onChange={(e) => setFormData({ ...formData, url: e.target.value })}
              className="w-full rounded-lg border border-white/30 bg-white/10 px-4 py-2 text-white placeholder-gray-300 backdrop-blur-sm focus:border-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
              placeholder="https://example.com/webcam.jpg"
            />
          </div>

          {/* Refresh Rate */}
          <div>
            <label htmlFor="refreshRate" className="mb-1 block text-sm font-medium text-gray-300">
              Tasa de Refresco (minutos)
            </label>
            <input
              id="refreshRate"
              type="number"
              min="1"
              max="1440"
              value={formData.refreshRate}
              onChange={(e) => setFormData({ ...formData, refreshRate: parseInt(e.target.value) })}
              className="w-full rounded-lg border border-white/30 bg-white/10 px-4 py-2 text-white placeholder-gray-300 backdrop-blur-sm focus:border-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
            />
          </div>

          {/* Sponsor Name */}
          <div>
            <label htmlFor="sponsorName" className="mb-1 block text-sm font-medium text-gray-300">
              Nombre del Sponsor (opcional)
            </label>
            <input
              id="sponsorName"
              type="text"
              value={formData.sponsorName}
              onChange={(e) => setFormData({ ...formData, sponsorName: e.target.value })}
              className="w-full rounded-lg border border-white/30 bg-white/10 px-4 py-2 text-white placeholder-gray-300 backdrop-blur-sm focus:border-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
              placeholder="Ej: Ayuntamiento de Madrid"
            />
          </div>

          {/* Sponsor URL */}
          <div>
            <label htmlFor="sponsorUrl" className="mb-1 block text-sm font-medium text-gray-300">
              URL del Sponsor (opcional)
            </label>
            <input
              id="sponsorUrl"
              type="url"
              value={formData.sponsorUrl}
              onChange={(e) => setFormData({ ...formData, sponsorUrl: e.target.value })}
              className="w-full rounded-lg border border-white/30 bg-white/10 px-4 py-2 text-white placeholder-gray-300 backdrop-blur-sm focus:border-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
              placeholder="https://sponsor.com"
            />
          </div>

          {/* Owner Name and URL */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="owner" className="mb-1 block text-sm font-medium text-gray-300">
                Propietario (opcional)
              </label>
              <input
                id="owner"
                type="text"
                value={formData.owner}
                onChange={(e) => setFormData({ ...formData, owner: e.target.value })}
                className="w-full rounded-lg border border-white/30 bg-white/10 px-4 py-2 text-white placeholder-gray-300 backdrop-blur-sm focus:border-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                placeholder="Ej: Ayuntamiento de Madrid"
              />
            </div>
            <div>
              <label htmlFor="ownerUrl" className="mb-1 block text-sm font-medium text-gray-300">
                URL del Propietario (opcional)
              </label>
              <input
                id="ownerUrl"
                type="url"
                value={formData.ownerUrl}
                onChange={(e) => setFormData({ ...formData, ownerUrl: e.target.value })}
                className="w-full rounded-lg border border-white/30 bg-white/10 px-4 py-2 text-white placeholder-gray-300 backdrop-blur-sm focus:border-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                placeholder="https://propietario.com"
              />
            </div>
          </div>

          {/* GPS Coordinates & Map Button */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-sm font-medium text-gray-300">Ubicación GPS</label>
              <button
                type="button"
                onClick={() => setShowLocationPicker(true)}
                className="flex items-center gap-1 text-xs text-purple-300 hover:text-purple-200 hover:underline"
              >
                <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
                Seleccionar en mapa
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="latitude" className="mb-1 block text-xs text-gray-400">
                  Latitud
                </label>
                <input
                  id="latitude"
                  type="number"
                  step="any"
                  value={formData.latitude}
                  onChange={(e) => setFormData({ ...formData, latitude: e.target.value })}
                  className="w-full rounded-lg border border-white/30 bg-white/10 px-4 py-2 text-white placeholder-gray-300 backdrop-blur-sm focus:border-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  placeholder="Ej: 40.4168"
                />
              </div>
              <div>
                <label htmlFor="longitude" className="mb-1 block text-xs text-gray-400">
                  Longitud
                </label>
                <input
                  id="longitude"
                  type="number"
                  step="any"
                  value={formData.longitude}
                  onChange={(e) => setFormData({ ...formData, longitude: e.target.value })}
                  className="w-full rounded-lg border border-white/30 bg-white/10 px-4 py-2 text-white placeholder-gray-300 backdrop-blur-sm focus:border-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  placeholder="Ej: -3.7038"
                />
              </div>
            </div>
          </div>

          {/* Timezone */}
          <div>
            <label htmlFor="timezone" className="mb-1 block text-sm font-medium text-gray-300">
              Zona Horaria
            </label>
            <select
              id="timezone"
              value={formData.timezone}
              onChange={(e) => setFormData({ ...formData, timezone: e.target.value })}
              className="w-full rounded-lg border border-white/30 bg-white/10 px-4 py-2 text-white placeholder-gray-300 backdrop-blur-sm focus:border-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 [&>option]:bg-gray-800"
            >
              <option value="UTC">UTC</option>
              <option value="Europe/Madrid">Europe/Madrid (España)</option>
              <option value="Europe/London">Europe/London</option>
              <option value="Europe/Paris">Europe/Paris</option>
              <option value="America/New_York">America/New_York</option>
              <option value="America/Los_Angeles">America/Los_Angeles</option>
              <option value="America/Chicago">America/Chicago</option>
              <option value="Asia/Tokyo">Asia/Tokyo</option>
              <option value="Australia/Sydney">Australia/Sydney</option>
            </select>
          </div>

          {/* OCR Enabled Toggle */}
          <div className="flex items-center gap-3">
            <input
              id="ocrEnabled"
              type="checkbox"
              checked={formData.ocrEnabled}
              onChange={(e) => setFormData({ ...formData, ocrEnabled: e.target.checked })}
              className="h-5 w-5 rounded border border-white/30 bg-white/10 text-purple-600 focus:ring-2 focus:ring-purple-500/50"
            />
            <label htmlFor="ocrEnabled" className="text-sm font-medium text-gray-300">
              Habilitar detección de fecha por OCR
            </label>
          </div>

          {/* Active Toggle */}
          <div className="flex items-center gap-3">
            <input
              id="active"
              type="checkbox"
              checked={formData.active}
              onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
              className="h-5 w-5 rounded border border-white/30 bg-white/10 text-purple-600 focus:ring-2 focus:ring-purple-500/50"
            />
            <label htmlFor="active" className="text-sm font-medium text-gray-300">
              Webcam activa
            </label>
          </div>

          {/* Error Message */}
          {error && (
            <div className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="flex-1 rounded-lg border border-white/30 bg-white/10 px-4 py-3 font-medium text-white transition-colors hover:bg-white/20 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="flex-1 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 px-4 py-3 font-medium text-white shadow-lg transition-all hover:from-purple-700 hover:to-pink-700 disabled:opacity-50"
            >
              {isLoading ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </div>

      {/* Location Picker Modal */}
      {showLocationPicker && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="relative h-[80vh] w-full max-w-4xl overflow-hidden rounded-xl bg-white shadow-2xl">
            <LocationPicker
              initialLatitude={formData.latitude !== '' ? Number(formData.latitude) : null}
              initialLongitude={formData.longitude !== '' ? Number(formData.longitude) : null}
              onLocationSelect={handleLocationSelect}
              onClose={() => setShowLocationPicker(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
