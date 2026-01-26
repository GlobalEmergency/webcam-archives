'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { WebcamList } from '@/components/admin/webcam-list';
import { WebcamEditor } from '@/components/admin/webcam-editor';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';

const PAGE_SIZE = 50;

interface Webcam {
  id: string;
  name: string;
  url: string;
  refreshRate: number;
  sponsorName?: string | null;
  sponsorUrl?: string | null;
  active: boolean;
  createdAt: string;
  snapshots?: Array<{
    id: string;
    s3Url: string;
    s3Key?: string;
    capturedAt: string;
  }>;
}

interface PaginationInfo {
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

export default function AdminWebcamsPage() {
  const { isAdmin, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [webcams, setWebcams] = useState<Webcam[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingWebcam, setEditingWebcam] = useState<Webcam | undefined>(undefined);
  const [pagination, setPagination] = useState<PaginationInfo | null>(null);
  const [activeFilter, setActiveFilter] = useState<'all' | 'true' | 'false'>('all');

  useEffect(() => {
    if (!authLoading && !isAdmin) {
      router.push('/');
    }
  }, [isAdmin, authLoading, router]);

  const fetchWebcams = useCallback(async (offset = 0, append = false) => {
    if (offset === 0) {
      setIsLoading(true);
    } else {
      setIsLoadingMore(true);
    }

    try {
      const activeParam = activeFilter === 'all' ? 'all' : activeFilter;
      const response = await fetch(
        `/api/webcams?limit=${PAGE_SIZE}&offset=${offset}&active=${activeParam}`
      );
      if (response.ok) {
        const result = await response.json();
        if (append) {
          setWebcams((prev) => [...prev, ...result.data]);
        } else {
          setWebcams(result.data);
        }
        setPagination(result.pagination);
      }
    } catch (error) {
      console.error('Failed to fetch webcams:', error);
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  }, [activeFilter]);

  const loadMore = useCallback(() => {
    if (pagination && pagination.hasMore && !isLoadingMore) {
      fetchWebcams(pagination.offset + pagination.limit, true);
    }
  }, [pagination, isLoadingMore, fetchWebcams]);

  useEffect(() => {
    if (isAdmin) {
      fetchWebcams(0, false);
    }
  }, [isAdmin, fetchWebcams]);

  const handleEdit = (webcam: Webcam) => {
    setEditingWebcam(webcam);
    setIsEditorOpen(true);
  };

  const handleNew = () => {
    setEditingWebcam(undefined);
    setIsEditorOpen(true);
  };

  const handleSave = () => {
    fetchWebcams(0, false);
  };

  const handleFilterChange = (filter: 'all' | 'true' | 'false') => {
    setActiveFilter(filter);
  };

  if (authLoading || (!isAdmin && isLoading)) {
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
        {/* Stats */}
        <div className="mb-8 grid gap-4 sm:grid-cols-3">
          <button
            onClick={() => handleFilterChange('all')}
            className={`rounded-lg border p-6 text-left transition-colors ${
              activeFilter === 'all'
                ? 'border-purple-500 bg-purple-500/10'
                : 'border-white/10 bg-white/5 hover:bg-white/10'
            } backdrop-blur-sm`}
          >
            <p className="text-sm text-gray-400">Total Webcams</p>
            <p className="text-2xl font-bold text-white">
              {pagination?.total.toLocaleString() || webcams.length}
            </p>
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
            <p className="text-2xl font-bold text-green-400">
              {activeFilter === 'true' ? pagination?.total.toLocaleString() : '-'}
            </p>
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
            <p className="text-2xl font-bold text-gray-400">
              {activeFilter === 'false' ? pagination?.total.toLocaleString() : '-'}
            </p>
          </button>
        </div>

        {/* Pagination info */}
        {pagination && !isLoading && (
          <div className="mb-4 text-sm text-gray-400">
            Mostrando {webcams.length.toLocaleString()} de {pagination.total.toLocaleString()} webcams
          </div>
        )}

        {/* Webcam List */}
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-purple-600 border-t-transparent"></div>
          </div>
        ) : (
          <>
            <WebcamList webcams={webcams} onEdit={handleEdit} onRefresh={() => fetchWebcams(0, false)} />

            {/* Load More Button */}
            {pagination?.hasMore && (
              <div className="mt-8 flex justify-center">
                <button
                  onClick={loadMore}
                  disabled={isLoadingMore}
                  className="flex items-center gap-2 rounded-lg bg-purple-600/20 px-6 py-3 font-medium text-purple-400 transition-colors hover:bg-purple-600/30 disabled:opacity-50"
                >
                  {isLoadingMore ? (
                    <>
                      <svg
                        className="h-5 w-5 animate-spin"
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        />
                      </svg>
                      Cargando...
                    </>
                  ) : (
                    <>
                      Cargar más ({(pagination.total - webcams.length).toLocaleString()} restantes)
                    </>
                  )}
                </button>
              </div>
            )}
          </>
        )}

        {/* Editor Modal */}
        <WebcamEditor
          isOpen={isEditorOpen}
          onClose={() => setIsEditorOpen(false)}
          onSave={handleSave}
          webcam={editingWebcam}
        />
      </main>

      <Footer />
    </div>
  );
}
