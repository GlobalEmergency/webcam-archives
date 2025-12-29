import { Metadata } from 'next';
import Link from 'next/link';
import DashboardList from '@/components/dashboard-list';

export const metadata: Metadata = {
  title: 'Webcam Dashboards',
  description: 'Browse public webcam dashboards created by users',
  keywords: ['webcam', 'dashboards', 'live cameras', 'monitoring'],
};

export default function DashboardsPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white">
      {/* Header */}
      <header className="border-b border-white/10 bg-black/20 backdrop-blur-xl">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold">Webcam Dashboards</h1>
              <p className="mt-2 text-slate-300">
                Browse public dashboards or create your own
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

      {/* Dashboard List */}
      <main className="container mx-auto px-4 py-8">
        <DashboardList />
      </main>
    </div>
  );
}
