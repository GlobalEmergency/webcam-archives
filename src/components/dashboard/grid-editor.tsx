'use client';

import { useMemo, useCallback, useRef, useEffect, useState, ComponentType } from 'react';
import { GridLayout as RGL } from 'react-grid-layout';
import { GridWebcamCard } from './grid-webcam-card';
import {
  toGridLayout,
  fromGridLayout,
  DEFAULT_GRID_CONFIG,
  calculateRowHeight,
  type DashboardWebcam,
  type LayoutItem,
} from '@/lib/utils/grid';

import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';

// Custom GridLayout props type since @types/react-grid-layout is outdated for v2.x
interface GridLayoutProps {
  className?: string;
  layout: LayoutItem[];
  cols: number;
  rowHeight: number;
  width: number;
  margin?: [number, number];
  containerPadding?: [number, number];
  compactType?: 'vertical' | 'horizontal' | null;
  onLayoutChange?: (layout: LayoutItem[]) => void;
  isDraggable?: boolean;
  isResizable?: boolean;
  useCSSTransforms?: boolean;
  draggableHandle?: string;
  children?: React.ReactNode;
}

// Cast to correct props type
const GridLayout = RGL as unknown as ComponentType<GridLayoutProps>;

interface Webcam {
  id: string;
  name: string;
  snapshots?: Array<{ s3Url: string }>;
}

interface GridEditorProps {
  selectedWebcams: DashboardWebcam[];
  availableWebcams: Webcam[];
  onLayoutChange: (webcams: DashboardWebcam[]) => void;
  onRemove: (webcamId: string) => void;
}

export function GridEditor({
  selectedWebcams,
  availableWebcams: availableWebcamsProp,
  onLayoutChange,
  onRemove,
}: GridEditorProps) {
  // Track container width for responsive sizing
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(800);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateWidth = () => {
      setContainerWidth(container.offsetWidth);
    };

    updateWidth();

    const resizeObserver = new ResizeObserver(updateWidth);
    resizeObserver.observe(container);

    return () => resizeObserver.disconnect();
  }, []);

  // Ensure availableWebcams is always an array
  const availableWebcams = Array.isArray(availableWebcamsProp) ? availableWebcamsProp : [];

  // Convert to react-grid-layout format
  const layout = useMemo(() => toGridLayout(selectedWebcams), [selectedWebcams]);

  // Calculate row height for 16:9 aspect ratio based on container width
  const rowHeight = useMemo(() => calculateRowHeight(containerWidth), [containerWidth]);

  // Handle layout changes from drag/resize
  const handleLayoutChange = useCallback(
    (newLayout: LayoutItem[]) => {
      const updatedWebcams = fromGridLayout(newLayout, selectedWebcams);
      onLayoutChange(updatedWebcams);
    },
    [selectedWebcams, onLayoutChange]
  );

  if (selectedWebcams.length === 0) {
    return (
      <div
        ref={containerRef}
        className="flex h-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-600 p-8 text-center"
      >
        <div className="mb-2 text-gray-400">No hay cámaras seleccionadas</div>
        <div className="text-sm text-gray-500">
          Haz click en el mapa o usa el buscador para añadir cámaras
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="grid-editor-container">
      <GridLayout
        className="layout"
        layout={layout}
        cols={DEFAULT_GRID_CONFIG.columns}
        rowHeight={rowHeight}
        width={containerWidth}
        margin={DEFAULT_GRID_CONFIG.margin}
        containerPadding={DEFAULT_GRID_CONFIG.containerPadding}
        compactType={DEFAULT_GRID_CONFIG.compactType}
        onLayoutChange={handleLayoutChange}
        isDraggable={true}
        isResizable={true}
        useCSSTransforms={true}
        draggableHandle=".grid-item-drag-handle"
      >
        {selectedWebcams.map((dashboardWebcam) => {
          const webcam = availableWebcams.find((w) => w.id === dashboardWebcam.webcamId);

          if (!webcam) {
            // Fallback for webcams not yet loaded
            return (
              <div key={dashboardWebcam.webcamId} className="grid-item-drag-handle">
                <div className="flex h-full w-full animate-pulse items-center justify-center rounded-lg bg-gray-700">
                  <span className="text-xs text-gray-500">Cargando...</span>
                </div>
              </div>
            );
          }

          return (
            <div key={dashboardWebcam.webcamId} className="grid-item-drag-handle">
              <GridWebcamCard
                webcam={webcam}
                gridW={dashboardWebcam.gridW}
                gridH={dashboardWebcam.gridH}
                onRemove={() => onRemove(webcam.id)}
              />
            </div>
          );
        })}
      </GridLayout>
    </div>
  );
}
