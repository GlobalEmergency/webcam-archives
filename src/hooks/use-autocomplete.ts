'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useDebounce } from './use-debounce';

export interface UseAutocompleteOptions<T> {
  fetchFn: (query: string, signal: AbortSignal) => Promise<T[]>;
  debounceMs?: number;
  minChars?: number;
}

export interface UseAutocompleteReturn<T> {
  query: string;
  setQuery: (q: string) => void;
  results: T[];
  isLoading: boolean;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  selectedIndex: number;
  handleKeyDown: (e: React.KeyboardEvent) => void;
  selectItem: (index: number) => T | null;
  clear: () => void;
}

export function useAutocomplete<T>({
  fetchFn,
  debounceMs = 200,
  minChars = 1,
}: UseAutocompleteOptions<T>): UseAutocompleteReturn<T> {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<T[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);

  const debouncedQuery = useDebounce(query, debounceMs);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Fetch results when debounced query changes
  useEffect(() => {
    if (debouncedQuery.length < minChars) {
      setResults([]);
      setIsOpen(false);
      return;
    }

    // Abort previous request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsLoading(true);

    fetchFn(debouncedQuery, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setResults(data);
          setIsOpen(data.length > 0);
          setSelectedIndex(-1);
        }
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          console.error('Autocomplete fetch error:', error);
          setResults([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [debouncedQuery, fetchFn, minChars]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!isOpen || results.length === 0) return;

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex((prev) => (prev < results.length - 1 ? prev + 1 : 0));
          break;
        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex((prev) => (prev > 0 ? prev - 1 : results.length - 1));
          break;
        case 'Escape':
          e.preventDefault();
          setIsOpen(false);
          setSelectedIndex(-1);
          break;
        case 'Enter':
          e.preventDefault();
          if (selectedIndex >= 0 && selectedIndex < results.length) {
            // Selection handled by parent via selectItem
          }
          break;
      }
    },
    [isOpen, results.length, selectedIndex]
  );

  const selectItem = useCallback(
    (index: number): T | null => {
      if (index >= 0 && index < results.length) {
        const item = results[index];
        setQuery('');
        setResults([]);
        setIsOpen(false);
        setSelectedIndex(-1);
        return item;
      }
      return null;
    },
    [results]
  );

  const clear = useCallback(() => {
    setQuery('');
    setResults([]);
    setIsOpen(false);
    setSelectedIndex(-1);
  }, []);

  return {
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
  };
}
