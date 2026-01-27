'use client';

export type ViewMode = 'grid' | 'list' | 'map';

interface ViewModeToggleProps {
    mode: ViewMode;
    onChange: (mode: ViewMode) => void;
    availableModes?: ViewMode[];
    className?: string;
}

/**
 * Toggle button group for switching between grid, list, and map view modes
 */
export function ViewModeToggle({
    mode,
    onChange,
    availableModes = ['grid', 'list', 'map'],
    className = '',
}: ViewModeToggleProps) {
    const modeConfig = {
        grid: {
            label: 'Cuadrícula',
            icon: (
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 5a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM14 5a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zM14 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z"
                    />
                </svg>
            ),
        },
        list: {
            label: 'Lista',
            icon: (
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 6h16M4 12h16M4 18h16"
                    />
                </svg>
            ),
        },
        map: {
            label: 'Mapa',
            icon: (
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"
                    />
                </svg>
            ),
        },
    };

    return (
        <div className={`flex items-center gap-1 rounded-lg glass p-1 ${className}`} role="group">
            {availableModes.map((viewMode) => {
                const config = modeConfig[viewMode];
                const isActive = mode === viewMode;

                return (
                    <button
                        key={viewMode}
                        onClick={() => onChange(viewMode)}
                        className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-all ${isActive
                                ? 'bg-purple-600/30 text-white shadow-sm'
                                : 'text-gray-400 hover:bg-white/5 hover:text-white'
                            }`}
                        aria-label={`Cambiar a vista de ${config.label}`}
                        aria-pressed={isActive}
                    >
                        {config.icon}
                        <span className="hidden sm:inline">{config.label}</span>
                    </button>
                );
            })}
        </div>
    );
}
