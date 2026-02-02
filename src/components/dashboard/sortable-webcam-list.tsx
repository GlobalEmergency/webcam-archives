'use client';

import { useMemo } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, X } from 'lucide-react';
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

interface SortableWebcamItemProps {
  dashboardWebcam: DashboardWebcam;
  webcam: Webcam;
  onRemove: (webcamId: string) => void;
  onGridChange: (webcamId: string, field: 'gridW' | 'gridH', value: number) => void;
}

function SortableWebcamItem({
  dashboardWebcam,
  webcam,
  onRemove,
  onGridChange,
}: SortableWebcamItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: dashboardWebcam.webcamId,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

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
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-3 rounded-lg border border-white/10 bg-gray-800/50 p-3 ${isDragging ? 'z-50 shadow-xl ring-2 ring-purple-500' : ''} `}
    >
      {/* Drag Handle */}
      <button
        {...attributes}
        {...listeners}
        className="flex-shrink-0 cursor-grab touch-none p-1 text-gray-400 hover:text-white active:cursor-grabbing"
        aria-label="Drag to reorder"
      >
        <GripVertical className="h-5 w-5" />
      </button>

      {/* Thumbnail */}
      <div className="h-12 w-16 flex-shrink-0 overflow-hidden rounded bg-gray-700">
        {thumbnailUrl ? (
          <Image
            src={thumbnailUrl}
            alt={webcam.name}
            width={64}
            height={48}
            className="h-full w-full object-cover"
            unoptimized
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-gray-500">
            No img
          </div>
        )}
      </div>

      {/* Name */}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white">{webcam.name}</p>
      </div>

      {/* Grid Controls */}
      <div className="flex items-center gap-2">
        <select
          value={dashboardWebcam.gridW}
          onChange={(e) => onGridChange(webcam.id, 'gridW', parseInt(e.target.value))}
          className="w-16 rounded border border-white/10 bg-gray-700 px-2 py-1 text-xs text-white"
          title="Column span"
        >
          {[1, 2, 3].map((val) => (
            <option key={val} value={val}>
              {val}x
            </option>
          ))}
        </select>
        <span className="text-xs text-gray-500">×</span>
        <select
          value={dashboardWebcam.gridH}
          onChange={(e) => onGridChange(webcam.id, 'gridH', parseInt(e.target.value))}
          className="w-16 rounded border border-white/10 bg-gray-700 px-2 py-1 text-xs text-white"
          title="Row span"
        >
          {[1, 2].map((val) => (
            <option key={val} value={val}>
              {val}y
            </option>
          ))}
        </select>
      </div>

      {/* Remove Button */}
      <button
        onClick={() => onRemove(webcam.id)}
        className="flex-shrink-0 rounded-full p-1.5 text-gray-400 transition-colors hover:bg-red-400/10 hover:text-red-400"
        aria-label={`Remove ${webcam.name}`}
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

interface SortableWebcamListProps {
  selectedWebcams: DashboardWebcam[];
  availableWebcams: Webcam[];
  onReorder: (webcams: DashboardWebcam[]) => void;
  onRemove: (webcamId: string) => void;
  onGridChange: (webcamId: string, field: 'gridW' | 'gridH', value: number) => void;
}

export function SortableWebcamList({
  selectedWebcams,
  availableWebcams: availableWebcamsProp,
  onReorder,
  onRemove,
  onGridChange,
}: SortableWebcamListProps) {
  // Ensure availableWebcams is always an array
  const availableWebcams = Array.isArray(availableWebcamsProp) ? availableWebcamsProp : [];
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const webcamIds = useMemo(() => selectedWebcams.map((w) => w.webcamId), [selectedWebcams]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = selectedWebcams.findIndex((w) => w.webcamId === active.id);
      const newIndex = selectedWebcams.findIndex((w) => w.webcamId === over.id);

      const reordered = arrayMove(selectedWebcams, oldIndex, newIndex).map((w, i) => ({
        ...w,
        position: i,
      }));

      onReorder(reordered);
    }
  };

  if (selectedWebcams.length === 0) {
    return (
      <div className="py-12 text-center">
        <p className="text-sm text-gray-400">No hay cámaras seleccionadas.</p>
        <p className="mt-1 text-xs text-gray-500">
          Haz click en el mapa o busca para añadir cámaras.
        </p>
      </div>
    );
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={webcamIds} strategy={verticalListSortingStrategy}>
        <div className="space-y-2">
          {selectedWebcams.map((dashboardWebcam) => {
            const webcam = availableWebcams.find((w) => w.id === dashboardWebcam.webcamId);

            if (!webcam) return null;

            return (
              <SortableWebcamItem
                key={dashboardWebcam.webcamId}
                dashboardWebcam={dashboardWebcam}
                webcam={webcam}
                onRemove={onRemove}
                onGridChange={onGridChange}
              />
            );
          })}
        </div>
      </SortableContext>
    </DndContext>
  );
}
