import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { WebcamGrid } from '@/components/webcam-grid';

// Mock WebcamCard component
vi.mock('@/components/webcam-card', () => ({
  WebcamCard: ({ webcam }: any) => <div data-testid="webcam-card">{webcam.name}</div>,
}));

describe('WebcamGrid', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows loading state initially', () => {
    global.fetch = vi.fn(() => new Promise(() => {})) as any;

    render(<WebcamGrid />);
    expect(screen.getByText('Loading webcams...')).toBeInTheDocument();
  });

  it('renders webcams after successful fetch', async () => {
    const mockWebcams = [
      {
        id: '1',
        name: 'Webcam 1',
        url: 'https://example.com/1.jpg',
        refreshRate: 900,
        active: true,
        createdAt: '2024-01-01',
        snapshots: [],
      },
      {
        id: '2',
        name: 'Webcam 2',
        url: 'https://example.com/2.jpg',
        refreshRate: 900,
        active: true,
        createdAt: '2024-01-01',
        snapshots: [],
      },
    ];

    global.fetch = vi.fn(() =>
      Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve({
            data: mockWebcams,
            pagination: { total: 2, limit: 50, offset: 0, hasMore: false },
          }),
      })
    ) as any;

    render(<WebcamGrid />);

    await waitFor(() => {
      expect(screen.getByText('Webcam 1')).toBeInTheDocument();
      expect(screen.getByText('Webcam 2')).toBeInTheDocument();
    });
  });

  it('shows empty state when no webcams exist', async () => {
    global.fetch = vi.fn(() =>
      Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve({
            data: [],
            pagination: { total: 0, limit: 50, offset: 0, hasMore: false },
          }),
      })
    ) as any;

    render(<WebcamGrid />);

    await waitFor(() => {
      expect(screen.getByText('No webcams found')).toBeInTheDocument();
      expect(
        screen.getByText('Try adjusting your filters or add a new webcam.')
      ).toBeInTheDocument();
    });
  });

  it('shows error state when fetch fails', async () => {
    global.fetch = vi.fn(() =>
      Promise.resolve({
        ok: false,
      })
    ) as any;

    render(<WebcamGrid />);

    await waitFor(() => {
      expect(screen.getByText(/Error:/)).toBeInTheDocument();
    });
  });

  it('handles network errors gracefully', async () => {
    global.fetch = vi.fn(() => Promise.reject(new Error('Network error'))) as any;

    render(<WebcamGrid />);

    await waitFor(() => {
      expect(screen.getByText(/Error: Network error/)).toBeInTheDocument();
    });
  });
});
