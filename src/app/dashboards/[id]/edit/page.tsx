'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import DashboardEditor from '@/components/dashboard-editor';

interface DashboardWebcam {
  id: string;
  webcamId: string;
  position: number;
  gridX: number;
  gridY: number;
  gridW: number;
  gridH: number;
  webcam: {
    id: string;
    name: string;
    url: string;
    snapshots?: Array<{ s3Url: string }>;
    latitude?: number;
    longitude?: number;
  };
}

interface Dashboard {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  userId: string;
  isPublic: boolean;
  webcams: DashboardWebcam[];
}

export default function EditDashboardPage() {
  const params = useParams();
  const router = useRouter();
  const { user, token, isLoading: authLoading } = useAuth();

  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const dashboardId = params.id as string;

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/?auth=login');
    }
  }, [user, authLoading, router]);

  // Fetch dashboard data
  useEffect(() => {
    if (!dashboardId || !token) return;

    const fetchDashboard = async () => {
      try {
        setLoading(true);
        const response = await fetch(`/api/dashboards/${dashboardId}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          if (response.status === 404) {
            throw new Error('Dashboard no encontrado');
          }
          if (response.status === 403) {
            throw new Error('No tienes permiso para editar este dashboard');
          }
          throw new Error('Error al cargar el dashboard');
        }

        const data = await response.json();
        setDashboard(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error desconocido');
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, [dashboardId, token]);

  // Check ownership
  useEffect(() => {
    if (dashboard && user && dashboard.userId !== user.id) {
      setError('No tienes permiso para editar este dashboard');
    }
  }, [dashboard, user]);

  // Show loading spinner
  if (authLoading || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-900 via-purple-900/20 to-slate-900">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-purple-500 border-t-transparent"></div>
          <p className="mt-4 text-slate-300">Cargando dashboard...</p>
        </div>
      </div>
    );
  }

  // Show error
  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-900 via-purple-900/20 to-slate-900">
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-500/20">
            <svg
              className="h-8 w-8 text-red-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </div>
          <h1 className="mb-2 text-xl font-bold text-white">Error</h1>
          <p className="mb-4 text-slate-300">{error}</p>
          <button
            onClick={() => router.back()}
            className="rounded-lg bg-white/10 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-white/20"
          >
            Volver
          </button>
        </div>
      </div>
    );
  }

  // Don't render if no dashboard or user doesn't own it
  if (!dashboard || !user || dashboard.userId !== user.id) {
    return null;
  }

  return <DashboardEditor existingDashboard={dashboard} />;
}
