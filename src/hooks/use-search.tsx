import { useState } from 'react';
import { useDebounce } from '@/hooks/use-debounce';

export function useSearch(initialValue = '') {
    const [searchQuery, setSearchQuery] = useState(initialValue);
    const debouncedSearchQuery = useDebounce(searchQuery, 500);

    return {
        searchQuery,
        setSearchQuery,
        debouncedSearchQuery,
    };
}
