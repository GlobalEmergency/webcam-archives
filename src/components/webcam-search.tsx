'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';

interface WebcamSearchProps {
    onSearchChange: (query: string) => void;
    placeholder?: string;
    debounceMs?: number;
    className?: string;
}

/**
 * Optimized search input with debouncing for webcam filtering
 */
export function WebcamSearch({
    onSearchChange,
    placeholder = 'Buscar por nombre...',
    debounceMs = 300,
    className = '',
}: WebcamSearchProps) {
    const [inputValue, setInputValue] = useState('');
    const [debouncedValue, setDebouncedValue] = useState('');

    // Debounce the search value
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedValue(inputValue);
        }, debounceMs);

        return () => clearTimeout(timer);
    }, [inputValue, debounceMs]);

    // Notify parent when debounced value changes
    useEffect(() => {
        onSearchChange(debouncedValue);
    }, [debouncedValue, onSearchChange]);

    const handleClear = useCallback(() => {
        setInputValue('');
        setDebouncedValue('');
    }, []);

    const showClearButton = inputValue.length > 0;

    return (
        <div className={`relative ${className}`}>
            <div className="relative">
                {/* Search Icon */}
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                    <svg
                        className="h-5 w-5 text-gray-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                        />
                    </svg>
                </div>

                {/* Input Field */}
                <input
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder={placeholder}
                    className="glass w-full rounded-lg py-2.5 pl-10 pr-10 text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    aria-label="Buscar webcams"
                />

                {/* Clear Button */}
                {showClearButton && (
                    <button
                        type="button"
                        onClick={handleClear}
                        className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-white focus:outline-none"
                        aria-label="Limpiar búsqueda"
                    >
                        <svg
                            className="h-5 w-5"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M6 18L18 6M6 6l12 12"
                            />
                        </svg>
                    </button>
                )}
            </div>

            {/* Loading indicator when debouncing */}
            {inputValue !== debouncedValue && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-gray-400 border-t-purple-500" />
                </div>
            )}
        </div>
    );
}
