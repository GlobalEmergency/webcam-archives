'use client';

import Image from 'next/image';
import type { WebcamWithLatestSnapshot } from '@/lib/types/webcam';

interface WebcamCardProps {
  webcam: WebcamWithLatestSnapshot;
  onUpdate: () => void;
}

export function WebcamCard({ webcam, onUpdate }: WebcamCardProps) {
  const latestSnapshot = webcam.snapshots?.[0];
  const imageUrl = latestSnapshot?.s3Url || '/placeholder.png';
  const detectedTime = latestSnapshot?.detectedDatetime || 'Not detected';
  const capturedAt = latestSnapshot
    ? new Date(latestSnapshot.capturedAt).toLocaleString('es-ES')
    : '--';

  const handleCapture = async () => {
    try {
      const response = await fetch(`/api/webcams/${webcam.id}/capture`, {
        method: 'POST',
      });
      if (response.ok) {
        onUpdate();
      }
    } catch (error) {
      console.error('Failed to capture:', error);
    }
  };

  return (
    <div className="glass overflow-hidden rounded-lg transition-transform hover:scale-105">
      <div className="relative h-48 bg-gray-800">
        {latestSnapshot && (
          <Image src={imageUrl} alt={webcam.name} fill className="object-cover" unoptimized />
        )}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-3">
          <p className="text-sm text-white">📅 {detectedTime}</p>
        </div>
      </div>

      <div className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-white">{webcam.name}</h3>
          <span className="rounded-full bg-green-500/20 px-2 py-1 text-xs text-green-400">
            Active
          </span>
        </div>

        <div className="mb-4 flex items-center gap-4 text-sm text-gray-300">
          <div className="flex items-center gap-1">
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            {Math.floor(webcam.refreshRate / 60)} min
          </div>
          <div className="flex items-center gap-1">
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            {capturedAt}
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={handleCapture}
            className="flex-1 rounded-md bg-purple-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-purple-700"
          >
            Capture
          </button>
          <button
            onClick={() => window.open(`/webcams/${webcam.id}/history`, '_blank')}
            className="flex-1 rounded-md bg-white/10 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-white/20"
          >
            History
          </button>
        </div>
      </div>
    </div>
  );
}
