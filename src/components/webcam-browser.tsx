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
    defaultViewMode = 'grid',
    className,
}: WebcamBrowserProps) {
    const { searchQuery, setSearchQuery, debouncedSearchQuery } = useSearch(initialSearchQuery);
    const [viewMode, setViewMode] = useState<ViewMode>(defaultViewMode);

    const handleWebcamSelect = useCallback((webcamId: string) => {
        if (mode !== 'select' || !onSelectionChange) return;

        const isSelected = selectedIds.includes(webcamId);
        if (isSelected) {
            onSelectionChange(selectedIds.filter(id => id !== webcamId));
        } else {
            onSelectionChange([...selectedIds, webcamId]);
        }
    }, [mode, selectedIds, onSelectionChange]);

    const availableModes: ViewMode[] = useMemo(() => {
        return ['grid', 'map'];
    }, []);

    // Placeholder components for search/toggle to keep it clean (or we could extract them)
    // Inline them here for simplicity as they were previously
    return (
        <div className={`space-y-6 ${className || ''}`}>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="w-full sm:max-w-md">
                    <SearchBar value={searchQuery} onChange={setSearchQuery} />
                </div>
                <div className="flex justify-end">
                    <ViewToggle currentMode={viewMode} onModeChange={setViewMode} availableModes={availableModes} />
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
        className="w-full p-2 rounded-md bg-white/10 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
    />
);

const ViewToggle = ({ currentMode, onModeChange, availableModes }: { currentMode: ViewMode, onModeChange: (mode: ViewMode) => void, availableModes: ViewMode[] }) => (
    <div className="flex gap-2">
        {availableModes.map(mode => (
            <button
                key={mode}
                onClick={() => onModeChange(mode)}
                className={`px-3 py-1 rounded-md text-sm ${currentMode === mode ? 'bg-purple-600 text-white' : 'bg-white/10 text-gray-300 hover:bg-white/20'}`}
            >
                {mode.charAt(0).toUpperCase() + mode.slice(1)}
            </button>
        ))}
    </div>
);

