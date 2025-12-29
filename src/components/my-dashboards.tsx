'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import Link from 'next/link';
import Image from 'next/image';

interface Dashboard {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
  webcams: Array<{
    id: string;
    webcam: {
      id: string;
      name: string;
      snapshots: Array<{
        s3Url: string;
      }>;
    };
  }>;
  _count: {
    webcams: number;
  };
}

export default function MyDashboards() {
  const router = useRouter();
  const { user, token, isLoading: authLoading } = useAuth();

  const [dashboards, setDashboards] = useState<Dashboard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/?auth=login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user) {
      fetchMyDashboards();
    }
  }, [user]);

  const fetchMyDashboards = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/dashboards?userId=${user?.id}`);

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

  const deleteDashboard = async (id: string) => {
    if (!confirm('Are you sure you want to delete this dashboard?')) {
      return;
    }

    try {
      setDeletingId(id);

      const response = await fetch(`/api/dashboards/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to delete dashboard');
      }

      setDashboards(dashboards.filter((d) => d.id !== id));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete dashboard');
    } finally {
      setDeletingId(null);
    }
  };

  const copyDashboardUrl = (slug: string) => {
    const url = `${window.location.origin}/dashboards/${slug}`;
    navigator.clipboard.writeText(url);
    alert('Dashboard URL copied to clipboard!');
  };

  if (authLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-500 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white">
      {/* Header */}
      <header className="border-b border-white/10 bg-black/20 backdrop-blur-xl">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold">My Dashboards</h1>
              <p className="mt-2 text-slate-300">
                Manage your custom webcam dashboards
              </p>
            </div>
            <div className="flex gap-3">
              <Link
                href="/"
                className="rounded-lg bg-white/10 px-4 py-2 text-sm font-medium transition-colors hover:bg-white/20"
              >
                Back to Home
              </Link>
              <Link
                href="/dashboards/new"
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium transition-colors hover:bg-blue-700"
              >
                Create Dashboard
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="container mx-auto px-4 py-8">
        {loading ? (
          <div className="flex min-h-[400px] items-center justify-center">
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-500 border-t-transparent"></div>
          </div>
        ) : error ? (
          <div className="flex min-h-[400px] items-center justify-center">
            <div className="text-center">
              <p className="text-xl text-red-400">Error: {error}</p>
              <button
                onClick={fetchMyDashboards}
                className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium transition-colors hover:bg-blue-700"
              >
                Try Again
              </button>
            </div>
          </div>
        ) : dashboards.length === 0 ? (
          <div className="flex min-h-[400px] items-center justify-center">
            <div className="text-center">
              <p className="text-xl text-slate-300">
                You haven&apos;t created any dashboards yet.
              </p>
              <Link
                href="/dashboards/new"
                className="mt-4 inline-block rounded-lg bg-blue-600 px-6 py-3 font-medium transition-colors hover:bg-blue-700"
              >
                Create Your First Dashboard
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
            {dashboards.map((dashboard) => {
              const previewSnapshots = dashboard.webcams
                .slice(0, 3)
                .map((w) => w.webcam.snapshots[0])
                .filter(Boolean);

              return (
                <div
                  key={dashboard.id}
                  className="overflow-hidden rounded-lg border border-white/10 bg-white/5 backdrop-blur-sm"
                >
                  {/* Preview */}
                  <Link href={`/dashboards/${dashboard.slug}`}>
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
                            Array.from({
                              length: 3 - previewSnapshots.length,
                            }).map((_, index) => (
                              <div
                                key={`placeholder-${index}`}
                                className="bg-slate-700"
                              />
                            ))}
                        </div>
                      ) : (
                        <div className="flex h-full items-center justify-center">
                          <p className="text-slate-400">No webcams</p>
                        </div>
                      )}
                    </div>
                  </Link>

                  {/* Info */}
                  <div className="p-4">
                    <div className="mb-3">
                      <h3 className="text-xl font-semibold">
                        {dashboard.title}
                      </h3>
                      {dashboard.description && (
                        <p className="mt-1 line-clamp-2 text-sm text-slate-300">
                          {dashboard.description}
                        </p>
                      )}
                    </div>

                    <div className="mb-3 flex items-center justify-between text-sm text-slate-400">
                      <span>{dashboard._count.webcams} webcams</span>
                      <span
                        className={
                          dashboard.isPublic
                            ? 'text-green-400'
                            : 'text-yellow-400'
                        }
                      >
                        {dashboard.isPublic ? 'Public' : 'Private'}
                      </span>
                    </div>

                    {/* Actions */}
                    <div className="grid grid-cols-3 gap-2">
                      <Link
                        href={`/dashboards/${dashboard.slug}`}
                        className="rounded bg-blue-600 px-3 py-2 text-center text-sm font-medium transition-colors hover:bg-blue-700"
                      >
                        View
                      </Link>
                      <button
                        onClick={() => copyDashboardUrl(dashboard.slug)}
                        className="rounded bg-green-600 px-3 py-2 text-sm font-medium transition-colors hover:bg-green-700"
                        title="Copy dashboard URL"
                      >
                        Share
                      </button>
                      <button
                        onClick={() => deleteDashboard(dashboard.id)}
                        disabled={deletingId === dashboard.id}
                        className="rounded bg-red-600 px-3 py-2 text-sm font-medium transition-colors hover:bg-red-700 disabled:opacity-50"
                      >
                        {deletingId === dashboard.id ? '...' : 'Delete'}
                      </button>
                    </div>

                    <div className="mt-3 text-xs text-slate-500">
                      Created {new Date(dashboard.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
