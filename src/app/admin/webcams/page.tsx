'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { WebcamList } from '@/components/admin/webcam-list';
import { WebcamEditor } from '@/components/admin/webcam-editor';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';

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

export default function AdminWebcamsPage() {
  const { isAdmin, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [webcams, setWebcams] = useState<Webcam[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingWebcam, setEditingWebcam] = useState<Webcam | undefined>(undefined);

  useEffect(() => {
    if (!authLoading && !isAdmin) {
      router.push('/');
    }
  }, [isAdmin, authLoading, router]);

  const fetchWebcams = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/webcams');
      if (response.ok) {
        const data = await response.json();
        setWebcams(data);
      }
    } catch (error) {
      console.error('Failed to fetch webcams:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      fetchWebcams();
    }
  }, [isAdmin]);

  const handleEdit = (webcam: Webcam) => {
    setEditingWebcam(webcam);
    setIsEditorOpen(true);
  };

  const handleNew = () => {
    setEditingWebcam(undefined);
    setIsEditorOpen(true);
  };

  const handleSave = () => {
    fetchWebcams();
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
          <div className="rounded-lg border border-white/10 bg-white/5 p-6 backdrop-blur-sm">
            <p className="text-sm text-gray-400">Total Webcams</p>
            <p className="text-2xl font-bold text-white">{webcams.length}</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/5 p-6 backdrop-blur-sm">
            <p className="text-sm text-gray-400">Activas</p>
            <p className="text-2xl font-bold text-green-400">
              {
                webcams.filter((w) => {
                  if (!w.active) return false;
                  const lastSnapshot = w.snapshots?.[0];
                  if (!lastSnapshot) return false;
                  const lastCaptureTime = new Date(lastSnapshot.capturedAt).getTime();
                  const oneHourAgo = Date.now() - 60 * 60 * 1000;
                  return lastCaptureTime > oneHourAgo;
                }).length
              }
            </p>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/5 p-6 backdrop-blur-sm">
            <p className="text-sm text-gray-400">Inactivas</p>
            <p className="text-2xl font-bold text-gray-400">
              {
                webcams.filter((w) => {
                  if (!w.active) return true;
                  const lastSnapshot = w.snapshots?.[0];
                  if (!lastSnapshot) return true;
                  const lastCaptureTime = new Date(lastSnapshot.capturedAt).getTime();
                  const oneHourAgo = Date.now() - 60 * 60 * 1000;
                  return lastCaptureTime <= oneHourAgo;
                }).length
              }
            </p>
          </div>
        </div>

        {/* Webcam List */}
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-purple-600 border-t-transparent"></div>
          </div>
        ) : (
          <WebcamList webcams={webcams} onEdit={handleEdit} onRefresh={fetchWebcams} />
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
