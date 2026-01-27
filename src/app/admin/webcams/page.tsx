'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { WebcamEditor } from '@/components/admin/webcam-editor';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { WebcamBrowser } from '@/components/webcam-browser';
import type { WebcamWithLatestSnapshot } from '@/lib/types/webcam';

export default function AdminWebcamsPage() {
  const { isAdmin, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingWebcam, setEditingWebcam] = useState<WebcamWithLatestSnapshot | undefined>(
    undefined
  );
  const [activeFilter, setActiveFilter] = useState<'all' | 'true' | 'false'>('all');
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  useEffect(() => {
    if (!authLoading && !isAdmin) {
      router.push('/');
    }
  }, [isAdmin, authLoading, router]);

  const handleEdit = (webcam: WebcamWithLatestSnapshot) => {
    setEditingWebcam(webcam);
    setIsEditorOpen(true);
  };

  const handleNew = () => {
    setEditingWebcam(undefined);
    setIsEditorOpen(true);
  };

  const handleSave = () => {
    // Increment trigger to reload grid
    setRefreshTrigger((prev) => prev + 1);
  };

  const handleFilterChange = (filter: 'all' | 'true' | 'false') => {
    setActiveFilter(filter);
  };

  if (authLoading || (!isAdmin && authLoading)) {
    // simple loading state
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mb-4 h-12 w-12 animate-spin rounded-full border-4 border-purple-600 border-t-transparent"></div>
          <p className="text-gray-400">Cargando...</p>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      {/* Page Title Section */}
      <div className="border-b border-white/10 bg-black/10 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-white">Administrador de Webcams</h1>
              <p className="mt-2 text-slate-300">Gestiona todas las webcams del sistema</p>
            </div>
            <button
              onClick={handleNew}
              className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 px-6 py-3 font-medium text-white transition-all hover:from-purple-700 hover:to-pink-700"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 4v16m8-8H4"
                />
              </svg>
              Nueva Webcam
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <main className="container mx-auto px-4 py-8">
        {/* Stats / Filters */}
        <div className="mb-8 grid gap-4 sm:grid-cols-3">
          <button
            onClick={() => handleFilterChange('all')}
            className={`rounded-lg border p-6 text-left transition-colors ${
              activeFilter === 'all'
                ? 'border-purple-500 bg-purple-500/10'
                : 'border-white/10 bg-white/5 hover:bg-white/10'
            } backdrop-blur-sm`}
          >
            <p className="text-sm text-gray-400">Todas las Webcams</p>
            <p className="text-2xl font-bold text-white">Filtrar Todo</p>
          </button>
          <button
            onClick={() => handleFilterChange('true')}
            className={`rounded-lg border p-6 text-left transition-colors ${
              activeFilter === 'true'
                ? 'border-green-500 bg-green-500/10'
                : 'border-white/10 bg-white/5 hover:bg-white/10'
            } backdrop-blur-sm`}
          >
            <p className="text-sm text-gray-400">Activas</p>
            <p className="text-2xl font-bold text-green-400">Filtrar Activas</p>
          </button>
          <button
            onClick={() => handleFilterChange('false')}
            className={`rounded-lg border p-6 text-left transition-colors ${
              activeFilter === 'false'
                ? 'border-gray-500 bg-gray-500/10'
                : 'border-white/10 bg-white/5 hover:bg-white/10'
            } backdrop-blur-sm`}
          >
            <p className="text-sm text-gray-400">Inactivas</p>
            <p className="text-2xl font-bold text-gray-400">Filtrar Inactivas</p>
          </button>
        </div>

        {/* Browser Component reusing Grid logic */}
        <WebcamBrowser
          onEdit={handleEdit}
          showAdminButtons={true}
          activeFilter={activeFilter}
          refreshTrigger={refreshTrigger}
        />

        {/* Editor Modal */}
        <WebcamEditor
          isOpen={isEditorOpen}
          onClose={() => setIsEditorOpen(false)}
          onSave={handleSave}
          webcam={editingWebcam as any} // Cast if type mismatch slightly between simple Webcam and with Snapshot. Usually compatible.
        />
      </main>

      <Footer />
    </div>
  );
}
