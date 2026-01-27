import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { ViewModeToggle } from '@/components/view-mode-toggle';

describe('ViewModeToggle', () => {
    it('renders all available view modes', () => {
        const onChange = vi.fn();
        render(<ViewModeToggle mode="grid" onChange={onChange} />);

        expect(screen.getByLabelText('Cambiar a vista de Cuadrícula')).toBeInTheDocument();
        expect(screen.getByLabelText('Cambiar a vista de Lista')).toBeInTheDocument();
        expect(screen.getByLabelText('Cambiar a vista de Mapa')).toBeInTheDocument();
    });

    it('highlights the active mode', () => {
        const onChange = vi.fn();
        render(<ViewModeToggle mode="map" onChange={onChange} />);

        const mapButton = screen.getByLabelText('Cambiar a vista de Mapa');
        expect(mapButton).toHaveAttribute('aria-pressed', 'true');
    });

    it('calls onChange when a different mode is clicked', async () => {
        const onChange = vi.fn();
        const user = userEvent.setup();

        render(<ViewModeToggle mode="grid" onChange={onChange} />);

        const mapButton = screen.getByLabelText('Cambiar a vista de Mapa');
        await user.click(mapButton);

        expect(onChange).toHaveBeenCalledWith('map');
    });

    it('renders only specified available modes', () => {
        const onChange = vi.fn();
        render(<ViewModeToggle mode="grid" onChange={onChange} availableModes={['grid', 'map']} />);

        expect(screen.getByLabelText('Cambiar a vista de Cuadrícula')).toBeInTheDocument();
        expect(screen.queryByLabelText('Cambiar a vista de Lista')).not.toBeInTheDocument();
        expect(screen.getByLabelText('Cambiar a vista de Mapa')).toBeInTheDocument();
    });

    it('applies custom className', () => {
        const onChange = vi.fn();
        const { container } = render(
            <ViewModeToggle mode="grid" onChange={onChange} className="custom-class" />
        );

        expect(container.firstChild).toHaveClass('custom-class');
    });
});
