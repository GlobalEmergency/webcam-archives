import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { WebcamSearch } from '@/components/webcam-search';

describe('WebcamSearch', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renders search input with placeholder', () => {
        const onSearchChange = vi.fn();
        render(<WebcamSearch onSearchChange={onSearchChange} />);

        const input = screen.getByPlaceholderText('Buscar por nombre...');
        expect(input).toBeInTheDocument();
    });

    it('calls onSearchChange with debounced value', async () => {
        const onSearchChange = vi.fn();
        const user = userEvent.setup();

        render(<WebcamSearch onSearchChange={onSearchChange} debounceMs={10} />);

        const input = screen.getByPlaceholderText('Buscar por nombre...');
        await user.type(input, 'test');

        // Should not call immediately
        expect(onSearchChange).not.toHaveBeenCalled();

        // Should call after debounce delay
        await waitFor(
            () => {
                expect(onSearchChange).toHaveBeenCalledWith('test');
            },
            { timeout: 1000 }
        );
    });

    it('shows clear button when input has text', async () => {
        const onSearchChange = vi.fn();
        const user = userEvent.setup();

        render(<WebcamSearch onSearchChange={onSearchChange} />);

        const input = screen.getByPlaceholderText('Buscar por nombre...');

        // Initially no clear button
        expect(screen.queryByLabelText('Limpiar búsqueda')).not.toBeInTheDocument();

        // Type something
        await user.type(input, 'test');

        // Clear button should appear
        expect(screen.getByLabelText('Limpiar búsqueda')).toBeInTheDocument();
    });

    it('clears input when clear button is clicked', async () => {
        const onSearchChange = vi.fn();
        const user = userEvent.setup();

        render(<WebcamSearch onSearchChange={onSearchChange} debounceMs={100} />);

        const input = screen.getByPlaceholderText('Buscar por nombre...') as HTMLInputElement;

        // Type something
        await user.type(input, 'test');
        expect(input.value).toBe('test');

        // Click clear button
        const clearButton = screen.getByLabelText('Limpiar búsqueda');
        await user.click(clearButton);

        // Input should be cleared
        expect(input.value).toBe('');

        // Should call onSearchChange with empty string after debounce
        await waitFor(
            () => {
                expect(onSearchChange).toHaveBeenCalledWith('');
            },
            { timeout: 200 }
        );
    });

    it('uses custom placeholder when provided', () => {
        const onSearchChange = vi.fn();
        render(<WebcamSearch onSearchChange={onSearchChange} placeholder="Buscar cámaras..." />);

        expect(screen.getByPlaceholderText('Buscar cámaras...')).toBeInTheDocument();
    });
});
