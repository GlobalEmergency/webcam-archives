'use client';

import { useMemo, useState, useCallback } from 'react';
import { useSearch } from '@/hooks/use-search';
import { WebcamGrid } from '@/components/webcam-grid';
import dynamic from 'next/dynamic';

const WebcamMap = dynamic(() => import('@/components/webcam-map').then((mod) => mod.WebcamMap), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center rounded-xl bg-white/5">
      <p className="text-white/50">Cargando mapa...</p>
    </div>
  ),
});
import type { WebcamWithLatestSnapshot } from '@/lib/types/webcam';

type ViewMode = 'grid' | 'map';

export interface WebcamBrowserProps {
  initialSearchQuery?: string;
  onEdit?: (webcam: WebcamWithLatestSnapshot) => void;
  showAdminButtons?: boolean;
  activeFilter?: 'all' | 'true' | 'false';
  refreshTrigger?: number;
  // Selection mode props
  mode?: 'browse' | 'select';
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
  defaultViewMode?: ViewMode;
  className?: string;
}

export function WebcamBrowser({
  initialSearchQuery = '',
  onEdit,
  showAdminButtons,
  activeFilter,
  refreshTrigger,
  mode = 'browse',
  selectedIds = [],
  onSelectionChange,
  defaultViewMode = 'map',
  className,
}: WebcamBrowserProps) {
  const { searchQuery, setSearchQuery, debouncedSearchQuery } = useSearch(initialSearchQuery);
  const [viewMode, setViewMode] = useState<ViewMode>(defaultViewMode);

  const handleWebcamSelect = useCallback(
    (webcamId: string) => {
      if (mode !== 'select' || !onSelectionChange) return;

      const isSelected = selectedIds.includes(webcamId);
      if (isSelected) {
        onSelectionChange(selectedIds.filter((id) => id !== webcamId));
      } else {
        onSelectionChange([...selectedIds, webcamId]);
      }
    },
    [mode, selectedIds, onSelectionChange]
  );

  const availableModes: ViewMode[] = useMemo(() => {
    return ['grid', 'map'];
  }, []);

  // Placeholder components for search/toggle to keep it clean (or we could extract them)
  // Inline them here for simplicity as they were previously
  return (
    <div className={`space-y-6 ${className || ''}`}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {viewMode === 'grid' ? (
          <div className="w-full sm:max-w-md">
            <SearchBar value={searchQuery} onChange={setSearchQuery} />
          </div>
        ) : (
          <div className="w-full sm:max-w-md" />
        )}
        <div className="flex justify-end">
          <ViewToggle
            currentMode={viewMode}
            onModeChange={setViewMode}
            availableModes={availableModes}
          />
        </div>
      </div>

      {viewMode === 'grid' && (
        <WebcamGrid
          searchQuery={debouncedSearchQuery}
          onEdit={onEdit}
          showAdminButtons={showAdminButtons}
          activeFilter={activeFilter}
          refreshTrigger={refreshTrigger}
          selectionMode={mode === 'select'}
          selectedIds={selectedIds}
          onSelect={handleWebcamSelect}
        />
      )}

      {viewMode === 'map' && (
        <div className="h-[600px] overflow-hidden rounded-xl border border-white/10 bg-black/40 shadow-2xl backdrop-blur-sm">
          <WebcamMap className="h-full w-full" />
        </div>
      )}

      {/* Contact message for adding cameras */}
      <div className="mt-6 rounded-xl border border-purple-500/30 bg-gradient-to-r from-purple-900/20 via-indigo-900/20 to-purple-900/20 p-5 backdrop-blur-sm">
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-purple-500/20">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5 text-purple-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
              />
            </svg>
          </div>
          <div className="text-center sm:text-left">
            <p className="font-medium text-white">¿Quieres que agreguemos más cámaras?</p>
            <p className="mt-1 text-sm text-gray-400">
              Escríbenos a{' '}
              <a
                href="mailto:info@globalemergency.online"
                className="inline-flex items-center gap-1 font-semibold text-purple-400 transition-colors hover:text-purple-300"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                  />
                </svg>
                info@globalemergency.online
              </a>{' '}
              e intentaremos agregar las cámaras de cualquier fuente web que nos proporciones.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// Placeholder components extracted to prevent re-renders
const SearchBar = ({ value, onChange }: { value: string; onChange: (val: string) => void }) => (
  <input
    type="text"
    placeholder="Buscar webcams..."
    value={value}
    onChange={(e) => onChange(e.target.value)}
    className="w-full rounded-md bg-white/10 p-2 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
  />
);

const ViewToggle = ({
  currentMode,
  onModeChange,
  availableModes,
}: {
  currentMode: ViewMode;
  onModeChange: (mode: ViewMode) => void;
  availableModes: ViewMode[];
}) => (
  <div className="flex gap-2">
    {availableModes.map((mode) => (
      <button
        key={mode}
        onClick={() => onModeChange(mode)}
        className={`rounded-md px-3 py-1 text-sm ${currentMode === mode ? 'bg-purple-600 text-white' : 'bg-white/10 text-gray-300 hover:bg-white/20'}`}
      >
        {mode.charAt(0).toUpperCase() + mode.slice(1)}
      </button>
    ))}
  </div>
);
