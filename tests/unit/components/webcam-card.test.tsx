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

// Mock the auth context
vi.mock('@/contexts/auth-context', () => ({
  useAuth: () => ({
    user: null,
    token: null,
    isAdmin: false,
    isLoading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  }),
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
        capturedAt: new Date().toISOString(), // Use current time for active status
        detectedDatetime: new Date().toISOString(),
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
    // The component renders the date via toLocaleString, so just check
    // that the emoji prefix is present (datetime is rendered)
    expect(screen.getByText(/📅/)).toBeInTheDocument();
  });

  it('shows "Sin datos" when datetime is not available', () => {
    const webcamWithoutDatetime = {
      ...mockWebcam,
      snapshots: [{ ...mockWebcam.snapshots![0], detectedDatetime: null, capturedAt: null }],
    };
    render(<WebcamCard webcam={webcamWithoutDatetime} onUpdate={mockOnUpdate} />);
    expect(screen.getByText(/Sin datos/)).toBeInTheDocument();
  });

  it('renders the webcam image', () => {
    render(<WebcamCard webcam={mockWebcam} onUpdate={mockOnUpdate} />);
    const img = screen.getByAltText('Test Webcam');
    expect(img).toBeInTheDocument();
  });

  it('does not render capture button for non-admin users', () => {
    render(<WebcamCard webcam={mockWebcam} onUpdate={mockOnUpdate} />);
    expect(screen.queryByRole('button', { name: /capture/i })).not.toBeInTheDocument();
  });

  it('does not render delete button for non-admin users', () => {
    render(<WebcamCard webcam={mockWebcam} onUpdate={mockOnUpdate} />);
    expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument();
  });

  it('handles image click', () => {
    const onImageClick = vi.fn();
    render(<WebcamCard webcam={mockWebcam} onUpdate={mockOnUpdate} onImageClick={onImageClick} />);

    // The image container is a button with accessible name from the contained text
    const imageContainer = screen.getByRole('button', { name: /Test Webcam/ });
    fireEvent.click(imageContainer);

    expect(onImageClick).toHaveBeenCalled();
  });
});
