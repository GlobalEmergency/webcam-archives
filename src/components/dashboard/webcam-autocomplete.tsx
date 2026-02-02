'use client';

import { useCallback, useRef, useEffect } from 'react';
import { Search, X, Loader2, Plus, Check, MapPin } from 'lucide-react';
import { useAutocomplete } from '@/hooks/use-autocomplete';
import { WebcamWithLatestSnapshot } from '@/lib/types/webcam';

interface WebcamAutocompleteProps {
  selectedIds: string[];
  onAddWebcam: (webcam: WebcamWithLatestSnapshot) => void;
  onCenterMap?: (lat: number, lng: number) => void;
  placeholder?: string;
}

async function fetchWebcams(
  query: string,
  signal: AbortSignal
): Promise<WebcamWithLatestSnapshot[]> {
  const response = await fetch(
    `/api/webcams?search=${encodeURIComponent(query)}&limit=10&active=true`,
    { signal }
  );
  if (!response.ok) throw new Error('Failed to fetch webcams');
  const data = await response.json();
  return data.data || [];
}

export function WebcamAutocomplete({
  selectedIds,
  onAddWebcam,
  onCenterMap,
  placeholder = 'Buscar cámara por nombre...',
}: WebcamAutocompleteProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const {
    query,
    setQuery,
    results,
    isLoading,
    isOpen,
    setIsOpen,
    selectedIndex,
    handleKeyDown,
    selectItem,
    clear,
  } = useAutocomplete<WebcamWithLatestSnapshot>({
    fetchFn: fetchWebcams,
    debounceMs: 200,
    minChars: 2,
  });

  // Handle click outside to close dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [setIsOpen]);

  const handleSelect = useCallback(
    (webcam: WebcamWithLatestSnapshot) => {
      if (!selectedIds.includes(webcam.id)) {
        onAddWebcam(webcam);
      }
      // Center map if webcam has coordinates
      const coords = webcam as WebcamWithLatestSnapshot & { latitude?: number; longitude?: number };
      if (onCenterMap && coords.latitude && coords.longitude) {
        onCenterMap(coords.latitude, coords.longitude);
      }
      clear();
    },
    [selectedIds, onAddWebcam, onCenterMap, clear]
  );

  const handleKeyDownWrapper = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && selectedIndex >= 0) {
        const item = selectItem(selectedIndex);
        if (item) {
          handleSelect(item);
        }
      } else {
        handleKeyDown(e);
      }
    },
    [handleKeyDown, selectedIndex, selectItem, handleSelect]
  );

  const getSnapshotUrl = (webcam: WebcamWithLatestSnapshot): string | null => {
    const snapshot = webcam.snapshots?.[0];
    if (snapshot?.s3Url) {
      return snapshot.s3Url.replace(
        'globalemergency-webcams.s3.eu-west-1.amazonaws.com',
        'd1bpccqwetkigj.cloudfront.net'
      );
    }
    return null;
  };

  return (
    <div className="relative w-full">
      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDownWrapper}
          onFocus={() => results.length > 0 && setIsOpen(true)}
          placeholder={placeholder}
          className="w-full rounded-lg border border-gray-700 bg-gray-800/50 py-3 pl-10 pr-10 text-white placeholder-gray-400 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-purple-500"
        />
        {isLoading && (
          <Loader2 className="absolute right-10 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-gray-400" />
        )}
        {query && (
          <button
            onClick={clear}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 transition-colors hover:bg-gray-700"
          >
            <X className="h-4 w-4 text-gray-400" />
          </button>
        )}
      </div>

      {/* Dropdown Results */}
      {isOpen && results.length > 0 && (
        <div
          ref={dropdownRef}
          className="absolute z-[110] mt-2 max-h-80 w-full overflow-hidden overflow-y-auto rounded-lg border border-gray-700 bg-gray-800 shadow-2xl"
        >
          {results.map((webcam, index) => {
            const isSelected = selectedIds.includes(webcam.id);
            const isHighlighted = index === selectedIndex;
            const thumbnailUrl = getSnapshotUrl(webcam);
            const coords = webcam as WebcamWithLatestSnapshot & {
              latitude?: number;
              longitude?: number;
            };

            return (
              <button
                key={webcam.id}
                onClick={() => handleSelect(webcam)}
                disabled={isSelected}
                className={`flex w-full items-center gap-3 p-3 text-left transition-colors ${isHighlighted ? 'bg-purple-600/30' : 'hover:bg-gray-700/50'} ${isSelected ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'} ${index !== results.length - 1 ? 'border-b border-gray-700/50' : ''} `}
              >
                {/* Thumbnail */}
                <div className="h-12 w-16 flex-shrink-0 overflow-hidden rounded bg-gray-700">
                  {thumbnailUrl ? (
                    <img
                      src={thumbnailUrl}
                      alt={webcam.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <Search className="h-4 w-4 text-gray-500" />
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white">{webcam.name}</p>
                  {coords.latitude && coords.longitude && (
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-gray-400">
                      <MapPin className="h-3 w-3" />
                      {coords.latitude.toFixed(2)}, {coords.longitude.toFixed(2)}
                    </p>
                  )}
                </div>

                {/* Action */}
                <div className="flex-shrink-0">
                  {isSelected ? (
                    <span className="flex items-center gap-1 rounded bg-green-400/10 px-2 py-1 text-xs text-green-400">
                      <Check className="h-3 w-3" />
                      Añadida
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 rounded bg-purple-400/10 px-2 py-1 text-xs text-purple-400 group-hover:bg-purple-400/20">
                      <Plus className="h-3 w-3" />
                      Añadir
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* No results message */}
      {isOpen && query.length >= 2 && results.length === 0 && !isLoading && (
        <div
          ref={dropdownRef}
          className="absolute z-[110] mt-2 w-full rounded-lg border border-gray-700 bg-gray-800 p-4 text-center shadow-2xl"
        >
          <p className="text-sm text-gray-400">No se encontraron cámaras para "{query}"</p>
        </div>
      )}
    </div>
  );
}
