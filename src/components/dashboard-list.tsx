'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';

interface Dashboard {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  createdAt: string;
  user: {
    id: string;
    name: string | null;
    email: string;
  };
  webcams: Array<{
    id: string;
    webcam: {
      id: string;
      name: string;
      snapshots: Array<{
        s3Url: string;
        capturedAt: string;
      }>;
    };
  }>;
  _count: {
    webcams: number;
  };
}

export default function DashboardList() {
  const [dashboards, setDashboards] = useState<Dashboard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchDashboards();
  }, []);

  const fetchDashboards = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/dashboards?limit=50');

      if (!response.ok) {
        throw new Error('Failed to fetch dashboards');
      }

      const data = await response.json();
      setDashboards(data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-500 border-t-transparent"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="text-center">
          <p className="text-xl text-red-400">Error: {error}</p>
          <button
            onClick={fetchDashboards}
            className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium transition-colors hover:bg-blue-700"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (dashboards.length === 0) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="text-center">
          <p className="text-xl text-slate-300">
            No dashboards found. Be the first to create one!
          </p>
          <Link
            href="/dashboards/new"
            className="mt-4 inline-block rounded-lg bg-blue-600 px-6 py-3 font-medium transition-colors hover:bg-blue-700"
          >
            Create Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-6 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
      {dashboards.map((dashboard) => {
        // Get first 3 webcam snapshots for preview
        const previewSnapshots = dashboard.webcams
          .slice(0, 3)
          .map((w) => w.webcam.snapshots[0])
          .filter(Boolean);

        return (
          <Link
            key={dashboard.id}
            href={`/dashboards/${dashboard.slug}`}
            className="group overflow-hidden rounded-lg border border-white/10 bg-white/5 backdrop-blur-sm transition-all hover:scale-[1.02] hover:border-white/20 hover:bg-white/10"
          >
            {/* Preview Images */}
            <div className="relative h-48 overflow-hidden bg-slate-800">
              {previewSnapshots.length > 0 ? (
                <div className="grid h-full grid-cols-3 gap-1">
                  {previewSnapshots.map((snapshot, index) => (
                    <div key={index} className="relative">
                      <Image
                        src={snapshot.s3Url}
                        alt={`Preview ${index + 1}`}
                        fill
                        className="object-cover"
                        unoptimized
                      />
                    </div>
                  ))}
                  {previewSnapshots.length < 3 &&
                    Array.from({ length: 3 - previewSnapshots.length }).map(
                      (_, index) => (
                        <div
                          key={`placeholder-${index}`}
                          className="bg-slate-700"
                        />
                      ),
                    )}
                </div>
              ) : (
                <div className="flex h-full items-center justify-center">
                  <p className="text-slate-400">No webcams</p>
                </div>
              )}
            </div>

            {/* Dashboard Info */}
            <div className="p-4">
              <h3 className="text-xl font-semibold group-hover:text-blue-400">
                {dashboard.title}
              </h3>

              {dashboard.description && (
                <p className="mt-2 line-clamp-2 text-sm text-slate-300">
                  {dashboard.description}
                </p>
              )}

              <div className="mt-4 flex items-center justify-between text-sm text-slate-400">
                <span>{dashboard._count.webcams} webcams</span>
                <span>
                  {new Date(dashboard.createdAt).toLocaleDateString()}
                </span>
              </div>

              <div className="mt-2 text-xs text-slate-500">
                By {dashboard.user.name || dashboard.user.email}
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
