'use client';

import { useEffect, useState } from 'react';
import { Maximize, Pencil } from 'lucide-react';
import Link from 'next/link';
import { WebcamCard } from './webcam-card';
import { Header } from './Header';
import { Footer } from './Footer';
import { FullscreenDashboard } from './fullscreen-dashboard';
import { trackDashboardView } from '@/lib/analytics';
import { useAuth } from '@/contexts/auth-context';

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
    refreshRate: number;
    active: boolean;
    sponsorName?: string | null;
    sponsorUrl?: string | null;
    createdAt: string;
    snapshots: Array<{
      id: string;
      s3Url: string;
      capturedAt: string;
      detectedDatetime: string | null;
    }>;
  };
}

interface Dashboard {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  userId: string;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    name: string | null;
    email: string;
  };
  webcams: DashboardWebcam[];
}

interface DashboardViewProps {
  dashboard: Dashboard;
}

export default function DashboardView({ dashboard }: DashboardViewProps) {
  const { user } = useAuth();

  // Check if current user is the owner
  const isOwner = user?.id === dashboard.userId;

  // Track dashboard view
  useEffect(() => {
    trackDashboardView({
      dashboard_id: dashboard.id,
      dashboard_slug: dashboard.slug,
      dashboard_title: dashboard.title,
      webcam_count: dashboard.webcams.length,
    });
  }, [dashboard]);

  // Auto-refresh dashboard every 5 minutes
  useEffect(() => {
    const interval = setInterval(
      () => {
        window.location.reload();
      },
      5 * 60 * 1000
    );

    return () => clearInterval(interval);
  }, []);

  // Sort webcams by position
  const sortedWebcams = [...dashboard.webcams].sort((a, b) => a.position - b.position);

  const [isFullscreen, setIsFullscreen] = useState(false);

  // Sync state with browser fullscreen changes
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  // Intercept F11 to trigger our custom fullscreen mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F11') {
        e.preventDefault();
        handleEnterFullscreen();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleEnterFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
    } catch (err) {
      console.error('Error attempting to enable full-screen mode:', err);
      // Fallback
      setIsFullscreen(true);
    }
  };

  const handleExitFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        setIsFullscreen(false);
      }
    } catch (err) {
      console.error('Error attempting to exit full-screen mode:', err);
      setIsFullscreen(false);
    }
  };

  if (isFullscreen) {
    return <FullscreenDashboard webcams={sortedWebcams} onClose={handleExitFullscreen} />;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      {/* Dashboard Info Section */}
      <div className="border-b border-white/10 bg-black/10 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h1 className="text-3xl font-bold text-white">{dashboard.title}</h1>
              {dashboard.description && (
                <p className="mt-2 text-slate-300">{dashboard.description}</p>
              )}
              <p className="mt-1 text-sm text-slate-400">
                Created by {dashboard.user.name || dashboard.user.email}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {isOwner && (
                <Link
                  href={`/dashboards/${dashboard.id}/edit`}
                  className="group flex items-center gap-2 rounded-lg border border-purple-500/30 bg-purple-500/10 px-4 py-2 text-sm font-medium text-purple-300 backdrop-blur-sm transition-all hover:border-purple-500/50 hover:bg-purple-500/20"
                >
                  <Pencil className="h-4 w-4 transition-transform group-hover:scale-110" />
                  Editar
                </Link>
              )}
              <button
                onClick={handleEnterFullscreen}
                className="group flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-white backdrop-blur-sm transition-all hover:border-white/20 hover:bg-white/10"
              >
                <Maximize className="h-4 w-4 transition-transform group-hover:scale-110" />
                Pantalla Completa
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Dashboard Grid */}
      <main className="container mx-auto px-4 py-8">
        {sortedWebcams.length === 0 ? (
          <div className="flex min-h-[400px] items-center justify-center">
            <div className="text-center">
              <p className="text-xl text-slate-300">No webcams added to this dashboard yet.</p>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
            {sortedWebcams.map((dashboardWebcam) => {
              const firstSnapshot = dashboardWebcam.webcam.snapshots[0];
              const webcam = {
                ...dashboardWebcam.webcam,
                snapshots: firstSnapshot
                  ? ([
                      {
                        ...firstSnapshot,
                        webcamId: dashboardWebcam.webcamId,
                        s3Key: '',
                        imageHash: '',
                      },
                    ] as any)
                  : ([] as any),
              };

              return (
                <div
                  key={dashboardWebcam.id}
                  className="aspect-square transition-transform hover:scale-[1.02]"
                >
                  <WebcamCard webcam={webcam} showAdminButtons={false} />
                </div>
              );
            })}
          </div>
        )}

        {/* Dashboard Info */}
        <div className="mt-12 rounded-lg border border-white/10 bg-white/5 p-6 backdrop-blur-sm">
          <h2 className="mb-4 text-xl font-semibold text-white">About this Dashboard</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-sm text-slate-400">Total Webcams</p>
              <p className="text-2xl font-bold text-white">{dashboard.webcams.length}</p>
            </div>
            <div>
              <p className="text-sm text-slate-400">Created</p>
              <p className="text-lg font-medium text-white">
                {new Date(dashboard.createdAt).toLocaleDateString()}
              </p>
            </div>
            <div>
              <p className="text-sm text-slate-400">Last Updated</p>
              <p className="text-lg font-medium text-white">
                {new Date(dashboard.updatedAt).toLocaleDateString()}
              </p>
            </div>
            <div>
              <p className="text-sm text-slate-400">Status</p>
              <p className="text-lg font-medium text-green-400">
                {dashboard.isPublic ? 'Public' : 'Private'}
              </p>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
