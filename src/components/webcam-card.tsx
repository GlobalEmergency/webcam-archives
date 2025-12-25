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
    <div className="glass rounded-lg overflow-hidden hover:scale-105 transition-transform">
      <div className="relative h-48 bg-gray-800">
        {latestSnapshot && (
          <Image
            src={imageUrl}
            alt={webcam.name}
            fill
            className="object-cover"
            unoptimized
          />
        )}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-3">
          <p className="text-white text-sm">📅 {detectedTime}</p>
        </div>
      </div>

      <div className="p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-semibold text-white">{webcam.name}</h3>
          <span className="px-2 py-1 bg-green-500/20 text-green-400 text-xs rounded-full">
            Active
          </span>
        </div>

        <div className="flex items-center text-sm text-gray-300 gap-4 mb-4">
          <div className="flex items-center gap-1">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            {Math.floor(webcam.refreshRate / 60)} min
          </div>
          <div className="flex items-center gap-1">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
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
            className="flex-1 bg-purple-600 hover:bg-purple-700 text-white py-2 px-4 rounded-md text-sm font-medium transition-colors"
          >
            Capture
          </button>
          <button
            onClick={() => window.open(`/webcams/${webcam.id}/history`, '_blank')}
            className="flex-1 bg-white/10 hover:bg-white/20 text-white py-2 px-4 rounded-md text-sm font-medium transition-colors"
          >
            History
          </button>
        </div>
      </div>
    </div>
  );
}
