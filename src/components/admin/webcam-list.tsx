'use client';

import Image from 'next/image';
import { useState } from 'react';
import { useAuth } from '@/contexts/auth-context';

interface Webcam {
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
  createdAt: string;
  snapshots?: Array<{
    id: string;
    s3Url: string;
    capturedAt: string;
  }>;
}

interface WebcamListProps {
  webcams: Webcam[];
  onEdit: (webcam: Webcam) => void;
  onRefresh: () => void;
}

export function WebcamList({ webcams, onEdit, onRefresh }: WebcamListProps) {
  const { token } = useAuth();
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const filteredWebcams = webcams.filter(
    (webcam) =>
      webcam.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      webcam.url.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleDelete = async (id: string) => {
    setIsDeleting(true);
    try {
      const response = await fetch(`/api/webcams/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        // Track analytics
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if (typeof window !== 'undefined' && (window as any).gtag) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (window as any).gtag('event', 'webcam_deleted', {
            webcam_id: id,
          });
        }
        onRefresh();
      }
    } catch (error) {
      console.error('Failed to delete:', error);
    } finally {
      setIsDeleting(false);
      setDeleteConfirm(null);
    }
  };

  const handleCapture = async (id: string, name: string) => {
    try {
      const response = await fetch(`/api/webcams/${id}/capture`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        // Track analytics
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if (typeof window !== 'undefined' && (window as any).gtag) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (window as any).gtag('event', 'webcam_manual_capture', {
            webcam_id: id,
            webcam_name: name,
          });
        }
        onRefresh();
      }
    } catch (error) {
      console.error('Failed to capture:', error);
    }
  };

  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="relative">
        <input
          type="text"
          placeholder="Buscar por nombre o URL..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 pl-10 text-white placeholder-gray-400 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
        />
        <svg
          className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
      </div>

      {/* Webcam Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filteredWebcams.map((webcam) => {
          // Check if webcam is truly active based on last snapshot time
          const isActive = (() => {
            if (!webcam.active) return false;
            const lastSnapshot = webcam.snapshots?.[0];
            if (!lastSnapshot) return false;
            const lastCaptureTime = new Date(lastSnapshot.capturedAt).getTime();
            const oneHourAgo = Date.now() - 60 * 60 * 1000;
            return lastCaptureTime > oneHourAgo;
          })();

          return (
            <div key={webcam.id} className="glass overflow-hidden rounded-lg">
              {/* Thumbnail */}
              <div className="relative h-40 bg-gray-800">
                {webcam.snapshots?.[0]?.s3Url && (
                  <Image
                    src={webcam.snapshots[0].s3Url}
                    alt={webcam.name}
                    fill
                    className="object-cover"
                    unoptimized
                  />
                )}
                {!isActive && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                    <span className="rounded-full bg-gray-600/80 px-3 py-1 text-sm font-medium text-white">
                      Inactiva
                    </span>
                  </div>
                )}
              </div>

              {/* Info */}
              <div className="p-4">
                <div className="mb-2 flex items-start justify-between">
                  <h3 className="font-semibold text-white">{webcam.name}</h3>
                  <span
                    className={`rounded-full px-2 py-1 text-xs ${
                      isActive ? 'bg-green-500/20 text-green-400' : 'bg-gray-500/20 text-gray-400'
                    }`}
                  >
                    {isActive ? 'Activa' : 'Inactiva'}
                  </span>
                </div>

                <p className="mb-2 truncate text-sm text-gray-400">{webcam.url}</p>

                <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-gray-400">
                  <span>🔄 {Math.floor(webcam.refreshRate / 60)} min</span>
                  {webcam.owner && <span>🏢 {webcam.owner}</span>}
                  {webcam.latitude && webcam.longitude && <span>📍 GPS</span>}
                  {webcam.externalId && (
                    <span className="rounded bg-white/10 px-1.5 py-0.5">
                      ID: {webcam.externalId}
                    </span>
                  )}
                </div>

                {/* Actions */}
                <div className="flex gap-2">
                  <button
                    onClick={() => handleCapture(webcam.id, webcam.name)}
                    className="flex-1 rounded-lg bg-blue-600/20 px-3 py-2 text-sm font-medium text-blue-400 transition-colors hover:bg-blue-600/30"
                  >
                    Capturar
                  </button>
                  <button
                    onClick={() => onEdit(webcam)}
                    className="flex-1 rounded-lg bg-purple-600/20 px-3 py-2 text-sm font-medium text-purple-400 transition-colors hover:bg-purple-600/30"
                  >
                    Editar
                  </button>
                  <button
                    onClick={() => setDeleteConfirm(webcam.id)}
                    className="flex-1 rounded-lg bg-red-600/20 px-3 py-2 text-sm font-medium text-red-400 transition-colors hover:bg-red-600/30"
                  >
                    Eliminar
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Empty State */}
      {filteredWebcams.length === 0 && (
        <div className="glass rounded-lg p-12 text-center">
          <p className="text-gray-400">
            {searchTerm ? 'No se encontraron webcams' : 'No hay webcams registradas'}
          </p>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 backdrop-blur-md sm:items-center">
          <div className="w-full max-w-sm rounded-t-2xl border border-white/30 bg-gradient-to-br from-purple-900/95 via-purple-800/95 to-indigo-900/95 p-6 shadow-2xl backdrop-blur-xl sm:rounded-2xl">
            <h3 className="mb-2 text-xl font-bold text-white">¿Eliminar Webcam?</h3>
            <p className="mb-6 text-sm text-gray-300">
              Esta acción marcará la webcam como inactiva. Los snapshots existentes se conservarán.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteConfirm(null)}
                disabled={isDeleting}
                className="flex-1 rounded-lg border border-white/30 bg-white/10 px-4 py-3 font-medium text-white transition-colors hover:bg-white/20 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={() => handleDelete(deleteConfirm)}
                disabled={isDeleting}
                className="flex-1 rounded-lg bg-red-600 px-4 py-3 font-medium text-white shadow-lg transition-colors hover:bg-red-700 disabled:opacity-50"
              >
                {isDeleting ? 'Eliminando...' : 'Eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
