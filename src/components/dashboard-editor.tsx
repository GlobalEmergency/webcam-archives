'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import Image from 'next/image';

interface Webcam {
  id: string;
  name: string;
  url: string;
  snapshots: Array<{
    s3Url: string;
  }>;
}

interface DashboardWebcam {
  webcamId: string;
  position: number;
  gridX: number;
  gridY: number;
  gridW: number;
  gridH: number;
}

export default function DashboardEditor() {
  const router = useRouter();
  const { user, token, isLoading: authLoading } = useAuth();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [availableWebcams, setAvailableWebcams] = useState<Webcam[]>([]);
  const [selectedWebcams, setSelectedWebcams] = useState<DashboardWebcam[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/?auth=login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    fetchWebcams();
  }, []);

  const fetchWebcams = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/webcams');

      if (!response.ok) {
        throw new Error('Failed to fetch webcams');
      }

      const data = await response.json();
      setAvailableWebcams(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const addWebcam = (webcamId: string) => {
    // Check if already added
    if (selectedWebcams.some((w) => w.webcamId === webcamId)) {
      return;
    }

    const newWebcam: DashboardWebcam = {
      webcamId,
      position: selectedWebcams.length,
      gridX: 0,
      gridY: 0,
      gridW: 1,
      gridH: 1,
    };

    setSelectedWebcams([...selectedWebcams, newWebcam]);
  };

  const removeWebcam = (webcamId: string) => {
    setSelectedWebcams(
      selectedWebcams
        .filter((w) => w.webcamId !== webcamId)
        .map((w, index) => ({ ...w, position: index })),
    );
  };

  const moveUp = (index: number) => {
    if (index === 0) return;

    const newWebcams = [...selectedWebcams];
    [newWebcams[index - 1], newWebcams[index]] = [
      newWebcams[index],
      newWebcams[index - 1],
    ];

    setSelectedWebcams(
      newWebcams.map((w, i) => ({ ...w, position: i })),
    );
  };

  const moveDown = (index: number) => {
    if (index === selectedWebcams.length - 1) return;

    const newWebcams = [...selectedWebcams];
    [newWebcams[index], newWebcams[index + 1]] = [
      newWebcams[index + 1],
      newWebcams[index],
    ];

    setSelectedWebcams(
      newWebcams.map((w, i) => ({ ...w, position: i })),
    );
  };

  const updateWebcamGrid = (
    webcamId: string,
    field: 'gridW' | 'gridH',
    value: number,
  ) => {
    setSelectedWebcams(
      selectedWebcams.map((w) =>
        w.webcamId === webcamId ? { ...w, [field]: value } : w,
      ),
    );
  };

  const saveDashboard = async () => {
    if (!title.trim()) {
      setError('Please enter a dashboard title');
      return;
    }

    if (selectedWebcams.length === 0) {
      setError('Please add at least one webcam to the dashboard');
      return;
    }

    try {
      setSaving(true);
      setError(null);

      const response = await fetch('/api/dashboards', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title,
          description: description || undefined,
          webcams: selectedWebcams,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to create dashboard');
      }

      const dashboard = await response.json();
      router.push(`/dashboards/${dashboard.slug}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setSaving(false);
    }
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
              <h1 className="text-3xl font-bold">Create Dashboard</h1>
              <p className="mt-2 text-slate-300">
                Design your custom webcam dashboard
              </p>
            </div>
            <button
              onClick={() => router.back()}
              className="rounded-lg bg-white/10 px-4 py-2 text-sm font-medium transition-colors hover:bg-white/20"
            >
              Cancel
            </button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="grid gap-8 lg:grid-cols-2">
          {/* Left Column - Dashboard Settings */}
          <div className="space-y-6">
            <div className="rounded-lg border border-white/10 bg-white/5 p-6 backdrop-blur-sm">
              <h2 className="mb-4 text-xl font-semibold">Dashboard Settings</h2>

              {error && (
                <div className="mb-4 rounded-lg border border-red-500/50 bg-red-500/10 p-3 text-sm text-red-300">
                  {error}
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Title *
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="My Webcam Dashboard"
                    className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-white placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                    maxLength={200}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Description
                  </label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe your dashboard..."
                    rows={3}
                    className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-white placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                    maxLength={1000}
                  />
                </div>
              </div>
            </div>

            {/* Available Webcams */}
            <div className="rounded-lg border border-white/10 bg-white/5 p-6 backdrop-blur-sm">
              <h2 className="mb-4 text-xl font-semibold">Available Webcams</h2>

              {loading ? (
                <div className="flex justify-center py-8">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent"></div>
                </div>
              ) : (
                <div className="space-y-2">
                  {availableWebcams.map((webcam) => {
                    const isAdded = selectedWebcams.some(
                      (w) => w.webcamId === webcam.id,
                    );

                    return (
                      <div
                        key={webcam.id}
                        className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 p-3"
                      >
                        <div className="flex items-center gap-3">
                          {webcam.snapshots[0] && (
                            <div className="relative h-12 w-16 overflow-hidden rounded">
                              <Image
                                src={webcam.snapshots[0].s3Url}
                                alt={webcam.name}
                                fill
                                className="object-cover"
                                unoptimized
                              />
                            </div>
                          )}
                          <span className="font-medium">{webcam.name}</span>
                        </div>
                        <button
                          onClick={() =>
                            isAdded
                              ? removeWebcam(webcam.id)
                              : addWebcam(webcam.id)
                          }
                          className={`rounded px-3 py-1 text-sm font-medium transition-colors ${
                            isAdded
                              ? 'bg-red-600 hover:bg-red-700'
                              : 'bg-blue-600 hover:bg-blue-700'
                          }`}
                        >
                          {isAdded ? 'Remove' : 'Add'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right Column - Selected Webcams */}
          <div className="space-y-6">
            <div className="rounded-lg border border-white/10 bg-white/5 p-6 backdrop-blur-sm">
              <h2 className="mb-4 text-xl font-semibold">
                Selected Webcams ({selectedWebcams.length})
              </h2>

              {selectedWebcams.length === 0 ? (
                <p className="py-8 text-center text-slate-400">
                  No webcams selected. Add webcams from the left panel.
                </p>
              ) : (
                <div className="space-y-3">
                  {selectedWebcams.map((dashboardWebcam, index) => {
                    const webcam = availableWebcams.find(
                      (w) => w.id === dashboardWebcam.webcamId,
                    );

                    if (!webcam) return null;

                    return (
                      <div
                        key={dashboardWebcam.webcamId}
                        className="rounded-lg border border-white/10 bg-white/5 p-4"
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <span className="font-medium">{webcam.name}</span>
                          <div className="flex gap-2">
                            <button
                              onClick={() => moveUp(index)}
                              disabled={index === 0}
                              className="rounded px-2 py-1 text-sm disabled:opacity-30"
                              title="Move up"
                            >
                              ↑
                            </button>
                            <button
                              onClick={() => moveDown(index)}
                              disabled={index === selectedWebcams.length - 1}
                              className="rounded px-2 py-1 text-sm disabled:opacity-30"
                              title="Move down"
                            >
                              ↓
                            </button>
                            <button
                              onClick={() => removeWebcam(webcam.id)}
                              className="rounded bg-red-600 px-2 py-1 text-sm hover:bg-red-700"
                            >
                              ✕
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="mb-1 block text-xs text-slate-400">
                              Width
                            </label>
                            <select
                              value={dashboardWebcam.gridW}
                              onChange={(e) =>
                                updateWebcamGrid(
                                  webcam.id,
                                  'gridW',
                                  parseInt(e.target.value),
                                )
                              }
                              className="w-full rounded border border-white/10 bg-white/5 px-2 py-1 text-sm"
                            >
                              {[1, 2, 3].map((val) => (
                                <option key={val} value={val}>
                                  {val} {val === 1 ? 'column' : 'columns'}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="mb-1 block text-xs text-slate-400">
                              Height
                            </label>
                            <select
                              value={dashboardWebcam.gridH}
                              onChange={(e) =>
                                updateWebcamGrid(
                                  webcam.id,
                                  'gridH',
                                  parseInt(e.target.value),
                                )
                              }
                              className="w-full rounded border border-white/10 bg-white/5 px-2 py-1 text-sm"
                            >
                              {[1, 2].map((val) => (
                                <option key={val} value={val}>
                                  {val} {val === 1 ? 'row' : 'rows'}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Save Button */}
            <button
              onClick={saveDashboard}
              disabled={saving || selectedWebcams.length === 0}
              className="w-full rounded-lg bg-blue-600 px-6 py-3 font-medium transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? 'Creating Dashboard...' : 'Create Dashboard'}
            </button>

            {/* Preview */}
            {selectedWebcams.length > 0 && (
              <div className="rounded-lg border border-white/10 bg-white/5 p-6 backdrop-blur-sm">
                <h3 className="mb-4 text-lg font-semibold">Preview</h3>
                <div className="grid gap-3 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
                  {selectedWebcams.map((dashboardWebcam) => {
                    const webcam = availableWebcams.find(
                      (w) => w.id === dashboardWebcam.webcamId,
                    );

                    if (!webcam || !webcam.snapshots[0]) return null;

                    return (
                      <div
                        key={dashboardWebcam.webcamId}
                        className="overflow-hidden rounded-lg border border-white/10"
                        style={{
                          gridColumn: `span ${dashboardWebcam.gridW}`,
                          gridRow: `span ${dashboardWebcam.gridH}`,
                        }}
                      >
                        <div className="relative aspect-video">
                          <Image
                            src={webcam.snapshots[0].s3Url}
                            alt={webcam.name}
                            fill
                            className="object-cover"
                            unoptimized
                          />
                        </div>
                        <div className="bg-black/40 p-2">
                          <p className="text-xs font-medium">{webcam.name}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
