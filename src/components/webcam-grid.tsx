'use client';

import { useEffect, useState } from 'react';
import { WebcamCard } from './webcam-card';
import type { WebcamWithLatestSnapshot } from '@/lib/types/webcam';

export function WebcamGrid() {
  const [webcams, setWebcams] = useState<WebcamWithLatestSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadWebcams = async () => {
    try {
      const response = await fetch('/api/webcams');
      if (!response.ok) throw new Error('Failed to load webcams');
      const data = await response.json();
      setWebcams(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWebcams();

    // Auto-refresh every 5 minutes
    const interval = setInterval(loadWebcams, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-white">Loading webcams...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="glass rounded-lg p-8 text-center">
        <p className="text-red-400">Error: {error}</p>
      </div>
    );
  }

  if (webcams.length === 0) {
    return (
      <div className="glass rounded-lg p-12 text-center">
        <svg
          className="mx-auto h-16 w-16 text-gray-400 mb-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"
          />
          <circle cx="12" cy="13" r="4" />
        </svg>
        <h3 className="text-xl font-semibold text-white mb-2">No webcams configured</h3>
        <p className="text-gray-300">Add your first webcam to start monitoring</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {webcams.map((webcam) => (
        <WebcamCard key={webcam.id} webcam={webcam} onUpdate={loadWebcams} />
      ))}
    </div>
  );
}
