import { Metadata } from 'next';
import Link from 'next/link';
import DashboardList from '@/components/dashboard-list';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';

export const metadata: Metadata = {
  title: 'Dashboards de Webcams Públicos',
  description:
    'Explora dashboards públicos de webcams creados por la comunidad. Monitorea múltiples cámaras en tiempo real y accede a archivos históricos de imágenes.',
  keywords: [
    'webcam',
    'dashboards',
    'cámaras en vivo',
    'monitoreo',
    'vigilancia',
    'dashboards públicos',
    'protección civil',
    'emergencias',
  ],
  openGraph: {
    title: 'Dashboards de Webcams Públicos',
    description: 'Explora dashboards públicos con múltiples webcams en tiempo real.',
    type: 'website',
    locale: 'es_ES',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Dashboards de Webcams',
    description: 'Explora dashboards públicos con múltiples webcams en tiempo real.',
  },
};

export default function DashboardsPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      {/* Dashboard List */}
      <main className="container mx-auto px-4 py-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-white">Public Dashboards</h2>
            <p className="mt-2 text-slate-300">Browse dashboards created by the community</p>
          </div>
          <Link
            href="/dashboards/new"
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
          >
            Create Dashboard
          </Link>
        </div>
        <DashboardList />
      </main>

      <Footer />
    </div>
  );
}
