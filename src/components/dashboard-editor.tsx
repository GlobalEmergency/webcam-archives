'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { HybridWebcamSelector } from '@/components/dashboard/hybrid-webcam-selector';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';

interface Webcam {
  id: string;
  name: string;
  url?: string;
  snapshots?: Array<{
    s3Url: string;
  }>;
  latitude?: number;
  longitude?: number;
}

interface DashboardWebcam {
  webcamId: string;
  position: number;
  gridX: number;
  gridY: number;
  gridW: number;
  gridH: number;
}

interface ExistingDashboard {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  isPublic: boolean;
  webcams: Array<{
    webcamId: string;
    position: number;
    gridX: number;
    gridY: number;
    gridW: number;
    gridH: number;
    webcam: Webcam;
  }>;
}

interface DashboardEditorProps {
  /** If provided, the editor is in edit mode */
  existingDashboard?: ExistingDashboard;
}

export default function DashboardEditor({ existingDashboard }: DashboardEditorProps = {}) {
  const isEditMode = !!existingDashboard;
  const router = useRouter();
  const { user, token, isLoading: authLoading } = useAuth();

  const [title, setTitle] = useState(existingDashboard?.title || '');
  const [description, setDescription] = useState(existingDashboard?.description || '');
  const [isPublic, setIsPublic] = useState(existingDashboard?.isPublic ?? true);
  const [availableWebcams, setAvailableWebcams] = useState<Webcam[]>(() => {
    // Initialize with webcams from existing dashboard if in edit mode
    if (existingDashboard?.webcams) {
      return existingDashboard.webcams.map((dw) => dw.webcam);
    }
    return [];
  });
  const [selectedWebcams, setSelectedWebcams] = useState<DashboardWebcam[]>(() => {
    // Initialize with existing selections if in edit mode
    if (existingDashboard?.webcams) {
      return existingDashboard.webcams.map((dw) => ({
        webcamId: dw.webcamId,
        position: dw.position,
        gridX: dw.gridX,
        gridY: dw.gridY,
        gridW: dw.gridW,
        gridH: dw.gridH,
      }));
    }
    return [];
  });
  const [, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/?auth=login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    // In edit mode, we already have webcams from the dashboard
    // Only fetch additional webcams if user searches/adds new ones via the map
    if (!isEditMode) {
      fetchWebcams();
    } else {
      setLoading(false);
    }
  }, [isEditMode]);

  const fetchWebcams = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/webcams');

      if (!response.ok) {
        throw new Error('Failed to fetch webcams');
      }

      const result = await response.json();
      // API returns { data: [...], pagination: {...} }
      const webcams = Array.isArray(result) ? result : result.data || [];

      // In edit mode, merge with existing webcams (don't overwrite)
      if (isEditMode) {
        setAvailableWebcams((prev) => {
          const existingIds = new Set(prev.map((w) => w.id));
          const newWebcams = webcams.filter((w: Webcam) => !existingIds.has(w.id));
          return [...prev, ...newWebcams];
        });
      } else {
        setAvailableWebcams(webcams);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleWebcamsChange = useCallback((webcams: DashboardWebcam[]) => {
    setSelectedWebcams(webcams);
  }, []);

  const handleAvailableWebcamsUpdate = useCallback((webcams: Webcam[]) => {
    setAvailableWebcams(webcams);
  }, []);

  const saveDashboard = async () => {
    if (!title.trim()) {
      setError('Por favor introduce un título para el dashboard');
      return;
    }

    if (selectedWebcams.length === 0) {
      setError('Por favor añade al menos una webcam al dashboard');
      return;
    }

    try {
      setSaving(true);
      setError(null);

      const url = isEditMode ? `/api/dashboards/${existingDashboard!.id}` : '/api/dashboards';
      const method = isEditMode ? 'PATCH' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title,
          description: description || undefined,
          isPublic,
          webcams: selectedWebcams,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(
          errorData.error || `Failed to ${isEditMode ? 'update' : 'create'} dashboard`
        );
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
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-500 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      {/* Page Title Section */}
      <div className="border-b border-white/10 bg-black/10 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-white">
                {isEditMode ? 'Editar Dashboard' : 'Crear Dashboard'}
              </h1>
              <p className="mt-2 text-slate-300">
                {isEditMode
                  ? 'Modifica tu dashboard personalizado'
                  : 'Diseña tu dashboard de webcams personalizado'}
              </p>
            </div>
            <button
              onClick={() => router.back()}
              className="rounded-lg bg-white/10 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-white/20"
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>

      <main className="container mx-auto px-4 py-8">
        <div className="space-y-6">
          {/* Dashboard Settings - Compact Header */}
          <div className="rounded-lg border border-white/10 bg-white/5 p-6 backdrop-blur-sm">
            {error && (
              <div className="mb-4 rounded-lg border border-red-500/50 bg-red-500/10 p-3 text-sm text-red-300">
                {error}
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <label className="mb-2 block text-sm font-medium">Título *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Mi Dashboard de Webcams"
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-white placeholder-slate-400 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  maxLength={200}
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">Descripción</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Descripción opcional..."
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-white placeholder-slate-400 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  maxLength={1000}
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">Visibilidad</label>
                <select
                  value={isPublic ? 'public' : 'private'}
                  onChange={(e) => setIsPublic(e.target.value === 'public')}
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-white focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                >
                  <option value="public" className="bg-gray-800">
                    Público
                  </option>
                  <option value="private" className="bg-gray-800">
                    Privado
                  </option>
                </select>
              </div>
            </div>
          </div>

          {/* Hybrid Webcam Selector */}
          <HybridWebcamSelector
            selectedWebcams={selectedWebcams}
            availableWebcams={availableWebcams}
            onWebcamsChange={handleWebcamsChange}
            onAvailableWebcamsUpdate={handleAvailableWebcamsUpdate}
          />

          {/* Save Button */}
          <div className="flex justify-end">
            <button
              onClick={saveDashboard}
              disabled={saving || selectedWebcams.length === 0 || !title.trim()}
              className="rounded-lg bg-purple-600 px-8 py-3 font-medium transition-colors hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving
                ? isEditMode
                  ? 'Guardando cambios...'
                  : 'Creando Dashboard...'
                : isEditMode
                  ? 'Guardar Cambios'
                  : 'Crear Dashboard'}
            </button>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
