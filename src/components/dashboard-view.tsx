'use client';

import { useEffect } from 'react';
import { WebcamCard } from './webcam-card';
import { Header } from './Header';
import { Footer } from './Footer';
import { trackDashboardView } from '@/lib/analytics';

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

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      {/* Dashboard Info Section */}
      <div className="border-b border-white/10 bg-black/10 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-6">
          <div>
            <h1 className="text-3xl font-bold text-white">{dashboard.title}</h1>
            {dashboard.description && (
              <p className="mt-2 text-slate-300">{dashboard.description}</p>
            )}
            <p className="mt-1 text-sm text-slate-400">
              Created by {dashboard.user.name || dashboard.user.email}
            </p>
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
                  className="transition-transform hover:scale-[1.02]"
                  style={{
                    gridColumn: `span ${Math.min(dashboardWebcam.gridW, 3)}`,
                    gridRow: `span ${dashboardWebcam.gridH}`,
                  }}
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
