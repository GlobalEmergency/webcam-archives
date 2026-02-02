'use client';

import { SortableWebcamList } from './sortable-webcam-list';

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

interface SelectionPanelProps {
  selectedWebcams: DashboardWebcam[];
  availableWebcams: Webcam[];
  onReorder: (webcams: DashboardWebcam[]) => void;
  onRemove: (webcamId: string) => void;
  onGridChange: (webcamId: string, field: 'gridW' | 'gridH', value: number) => void;
}

export function SelectionPanel({
  selectedWebcams,
  availableWebcams,
  onReorder,
  onRemove,
  onGridChange,
}: SelectionPanelProps) {
  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-white">
          Cámaras seleccionadas
          {selectedWebcams.length > 0 && (
            <span className="ml-2 text-sm font-normal text-purple-400">
              ({selectedWebcams.length})
            </span>
          )}
        </h3>
        {selectedWebcams.length > 0 && (
          <span className="text-xs text-gray-400">Arrastra para reordenar</span>
        )}
      </div>

      {/* Sortable List */}
      <div className="-mr-1 flex-1 overflow-y-auto pr-1">
        <SortableWebcamList
          selectedWebcams={selectedWebcams}
          availableWebcams={availableWebcams}
          onReorder={onReorder}
          onRemove={onRemove}
          onGridChange={onGridChange}
        />
      </div>
    </div>
  );
}
