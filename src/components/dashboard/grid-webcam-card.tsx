'use client';

import { X } from 'lucide-react';
import Image from 'next/image';

interface Webcam {
  id: string;
  name: string;
  snapshots?: Array<{ s3Url: string }>;
}

interface GridWebcamCardProps {
  webcam: Webcam;
  gridW: number;
  gridH: number;
  onRemove: () => void;
}

export function GridWebcamCard({ webcam, gridW, gridH, onRemove }: GridWebcamCardProps) {
  const getSnapshotUrl = (): string | null => {
    if (webcam.snapshots && webcam.snapshots.length > 0) {
      return webcam.snapshots[0].s3Url.replace(
        'globalemergency-webcams.s3.eu-west-1.amazonaws.com',
        'd1bpccqwetkigj.cloudfront.net'
      );
    }
    return null;
  };

  const thumbnailUrl = getSnapshotUrl();

  return (
    <div className="group relative h-full w-full overflow-hidden rounded-lg border border-white/20 bg-gray-800/80">
      {/* Thumbnail - use object-contain to show complete image with letterboxing */}
      <div className="absolute inset-0 bg-black">
        {thumbnailUrl ? (
          <Image
            src={thumbnailUrl}
            alt={webcam.name}
            fill
            className="object-contain"
            unoptimized
            draggable={false}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gray-700 text-xs text-gray-500">
            Sin imagen
          </div>
        )}
      </div>

      {/* Overlay gradient */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

      {/* Name */}
      <div className="absolute bottom-0 left-0 right-0 p-2">
        <p className="truncate text-xs font-medium text-white">{webcam.name}</p>
        <p className="text-[10px] text-gray-400">
          {gridW}×{gridH}
        </p>
      </div>

      {/* Remove button */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          onRemove();
        }}
        className="absolute right-1 top-1 z-10 rounded-full bg-black/50 p-1 text-white/70 opacity-0 transition-colors hover:bg-red-500/80 hover:text-white group-hover:opacity-100"
        aria-label={`Eliminar ${webcam.name}`}
      >
        <X className="h-3 w-3" />
      </button>

      {/* Drag indicator (visual feedback) */}
      <div className="absolute left-1 top-1 rounded bg-black/50 px-1.5 py-0.5 text-[10px] text-white/50 opacity-0 transition-opacity group-hover:opacity-100">
        Arrastra
      </div>
    </div>
  );
}
