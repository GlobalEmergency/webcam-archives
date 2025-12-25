import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WebcamCard } from '@/components/webcam-card';
import type { WebcamWithLatestSnapshot } from '@/lib/types/webcam';

// Mock Next.js Image component
vi.mock('next/image', () => ({
  default: (props: any) => {
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    return <img {...props} />;
  },
}));

describe('WebcamCard', () => {
  const mockWebcam: WebcamWithLatestSnapshot = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    name: 'Test Webcam',
    url: 'https://example.com/webcam.jpg',
    refreshRate: 900,
    active: true,
    createdAt: '2024-01-01T00:00:00Z',
    snapshots: [
      {
        id: '123e4567-e89b-12d3-a456-426614174001',
        webcamId: '123e4567-e89b-12d3-a456-426614174000',
        s3Key: 'webcams/123/image.jpg',
        s3Url: 'https://s3.example.com/image.jpg',
        capturedAt: '2024-01-01T12:00:00Z',
        detectedDatetime: '2024-01-01 12:00:00',
        width: 1920,
        height: 1080,
        fileSize: 500000,
        imageHash: 'abc123',
      },
    ],
  };

  const mockOnUpdate = vi.fn();

  it('renders webcam name correctly', () => {
    render(<WebcamCard webcam={mockWebcam} onUpdate={mockOnUpdate} />);
    expect(screen.getByText('Test Webcam')).toBeInTheDocument();
  });

  it('displays active status', () => {
    render(<WebcamCard webcam={mockWebcam} onUpdate={mockOnUpdate} />);
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('shows detected datetime when available', () => {
    render(<WebcamCard webcam={mockWebcam} onUpdate={mockOnUpdate} />);
    expect(screen.getByText(/2024-01-01 12:00:00/)).toBeInTheDocument();
  });

  it('shows "Not detected" when datetime is not available', () => {
    const webcamWithoutDatetime = {
      ...mockWebcam,
      snapshots: [{ ...mockWebcam.snapshots![0], detectedDatetime: null }],
    };
    render(<WebcamCard webcam={webcamWithoutDatetime} onUpdate={mockOnUpdate} />);
    expect(screen.getByText(/Not detected/)).toBeInTheDocument();
  });

  it('displays refresh rate in minutes', () => {
    render(<WebcamCard webcam={mockWebcam} onUpdate={mockOnUpdate} />);
    expect(screen.getByText('15 min')).toBeInTheDocument();
  });

  it('renders capture button', () => {
    render(<WebcamCard webcam={mockWebcam} onUpdate={mockOnUpdate} />);
    expect(screen.getByRole('button', { name: /capture/i })).toBeInTheDocument();
  });

  it('renders history button', () => {
    render(<WebcamCard webcam={mockWebcam} onUpdate={mockOnUpdate} />);
    expect(screen.getByRole('button', { name: /history/i })).toBeInTheDocument();
  });

  it('calls onUpdate after successful capture', async () => {
    global.fetch = vi.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({}),
      })
    ) as any;

    render(<WebcamCard webcam={mockWebcam} onUpdate={mockOnUpdate} />);

    const captureButton = screen.getByRole('button', { name: /capture/i });
    fireEvent.click(captureButton);

    // Wait for async operation
    await vi.waitFor(() => {
      expect(mockOnUpdate).toHaveBeenCalled();
    });
  });

  it('handles capture error gracefully', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    global.fetch = vi.fn(() => Promise.reject(new Error('Network error'))) as any;

    render(<WebcamCard webcam={mockWebcam} onUpdate={mockOnUpdate} />);

    const captureButton = screen.getByRole('button', { name: /capture/i });
    fireEvent.click(captureButton);

    await vi.waitFor(() => {
      expect(consoleErrorSpy).toHaveBeenCalled();
    });

    consoleErrorSpy.mockRestore();
  });
});
