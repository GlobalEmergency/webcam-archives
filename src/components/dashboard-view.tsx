'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { WebcamCard } from './webcam-card';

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
  const router = useRouter();

  // Auto-refresh dashboard every 5 minutes - fetch latest data without full page reload
  useEffect(() => {
    const interval = setInterval(
      () => {
        router.refresh();
      },
      5 * 60 * 1000
    );

    return () => clearInterval(interval);
  }, [router]);

  // Sort webcams by position
  const sortedWebcams = [...dashboard.webcams].sort((a, b) => a.position - b.position);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white">
      {/* Header */}
      <header className="border-b border-white/10 bg-black/20 backdrop-blur-xl">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold">{dashboard.title}</h1>
              {dashboard.description && (
                <p className="mt-2 text-slate-300">{dashboard.description}</p>
              )}
              <p className="mt-1 text-sm text-slate-400">
                Created by {dashboard.user.name || dashboard.user.email}
              </p>
            </div>
            <Link
              href="/"
              className="rounded-lg bg-white/10 px-4 py-2 text-sm font-medium transition-colors hover:bg-white/20"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </header>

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
          <h2 className="mb-4 text-xl font-semibold">About this Dashboard</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-sm text-slate-400">Total Webcams</p>
              <p className="text-2xl font-bold">{dashboard.webcams.length}</p>
            </div>
            <div>
              <p className="text-sm text-slate-400">Created</p>
              <p className="text-lg font-medium">
                {new Date(dashboard.createdAt).toLocaleDateString()}
              </p>
            </div>
            <div>
              <p className="text-sm text-slate-400">Last Updated</p>
              <p className="text-lg font-medium">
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

      {/* Footer */}
      <footer className="mt-12 border-t border-white/10 bg-black/20 py-6">
        <div className="container mx-auto px-4 text-center text-sm text-slate-400">
          <p>Share this dashboard: {window.location.href}</p>
        </div>
      </footer>
    </div>
  );
}
