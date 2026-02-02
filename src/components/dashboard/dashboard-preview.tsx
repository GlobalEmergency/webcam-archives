'use client';

import Image from 'next/image';

interface Webcam {
  id: string;
  name: string;
  snapshots?: Array<{ s3Url: string }>;
}

interface DashboardWebcam {
  webcamId: string;
  position: number;
  gridX: number;
  gridY: number;
  gridW: number;
  gridH: number;
}

interface DashboardPreviewProps {
  selectedWebcams: DashboardWebcam[];
  availableWebcams: Webcam[];
}

export function DashboardPreview({
  selectedWebcams,
  availableWebcams: availableWebcamsProp,
}: DashboardPreviewProps) {
  // Ensure availableWebcams is always an array
  const availableWebcams = Array.isArray(availableWebcamsProp) ? availableWebcamsProp : [];
  const getSnapshotUrl = (webcam: Webcam): string | null => {
    if (webcam.snapshots && webcam.snapshots.length > 0) {
      return webcam.snapshots[0].s3Url.replace(
        'globalemergency-webcams.s3.eu-west-1.amazonaws.com',
        'd1bpccqwetkigj.cloudfront.net'
      );
    }
    return null;
  };

  if (selectedWebcams.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-gray-600 p-8 text-center">
        <p className="text-sm text-gray-400">
          La vista previa aparecerá aquí cuando selecciones cámaras
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <h4 className="text-sm font-medium text-gray-300">Vista previa del grid</h4>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {selectedWebcams.map((dashboardWebcam) => {
          const webcam = availableWebcams.find((w) => w.id === dashboardWebcam.webcamId);

          if (!webcam) return null;

          const thumbnailUrl = getSnapshotUrl(webcam);

          return (
            <div
              key={dashboardWebcam.webcamId}
              className="overflow-hidden rounded-lg border border-white/10 bg-gray-800/50"
              style={{
                gridColumn: `span ${Math.min(dashboardWebcam.gridW, 3)}`,
                gridRow: `span ${dashboardWebcam.gridH}`,
              }}
            >
              <div className="relative aspect-video">
                {thumbnailUrl ? (
                  <Image
                    src={thumbnailUrl}
                    alt={webcam.name}
                    fill
                    className="object-cover"
                    unoptimized
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gray-700 text-xs text-gray-500">
                    Sin imagen
                  </div>
                )}
              </div>
              <div className="bg-black/60 px-2 py-1.5">
                <p className="truncate text-xs font-medium text-white">{webcam.name}</p>
                <p className="text-[10px] text-gray-400">
                  {dashboardWebcam.gridW}×{dashboardWebcam.gridH}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
