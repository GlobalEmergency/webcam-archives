'use client';

import { useEffect, useState } from 'react';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { WebcamViewer } from '@/components/webcam-viewer';
import type { WebcamWithLatestSnapshot } from '@/lib/types/webcam';

export default function SharedWebcamPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const webcamId = params.webcamId as string;
  const snapshotId = searchParams.get('snapshot');

  const [webcam, setWebcam] = useState<WebcamWithLatestSnapshot | null>(null);
  const [allWebcams, setAllWebcams] = useState<WebcamWithLatestSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isViewerOpen, setIsViewerOpen] = useState(false);

  useEffect(() => {
    const fetchWebcam = async () => {
      try {
        setLoading(true);

        // Fetch all webcams first for navigation
        const allWebcamsResponse = await fetch('/api/webcams?limit=500');
        let allWebcamsData: WebcamWithLatestSnapshot[] = [];
        if (allWebcamsResponse.ok) {
          const response = await allWebcamsResponse.json();
          allWebcamsData = response.data || [];
          setAllWebcams(allWebcamsData);
        }

        // Find the specific webcam from the list
        const targetWebcam = allWebcamsData.find((w) => w.id === webcamId);

        if (!targetWebcam) {
          // If not found in list, try to fetch it directly
          const webcamResponse = await fetch(`/api/webcams/${webcamId}`);
          if (!webcamResponse.ok) {
            throw new Error('Webcam not found');
          }
          const webcamData = await webcamResponse.json();
          setWebcam(webcamData);
          setAllWebcams([webcamData]);
        } else {
          setWebcam(targetWebcam);
        }

        // Auto-open viewer after loading
        setIsViewerOpen(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load webcam');
      } finally {
        setLoading(false);
      }
    };

    if (webcamId) {
      fetchWebcam();
    }
  }, [webcamId]);

  const handleCloseViewer = () => {
    setIsViewerOpen(false);
    // Redirect to home after closing
    router.push('/');
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex flex-1 items-center justify-center">
          <div className="text-center">
            <div className="mb-4 h-12 w-12 animate-spin rounded-full border-4 border-purple-600 border-t-transparent"></div>
            <p className="text-gray-400">Cargando webcam...</p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (error || !webcam) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="container mx-auto flex flex-1 items-center justify-center px-4 py-8">
          <div className="text-center">
            <h1 className="mb-4 text-3xl font-bold text-white">Webcam no encontrada</h1>
            <p className="mb-6 text-gray-400">
              {error || 'La webcam que buscas no existe o no está disponible.'}
            </p>
            <Link
              href="/"
              className="inline-block rounded-lg bg-purple-600 px-6 py-3 font-medium text-white transition-colors hover:bg-purple-700"
            >
              Volver al inicio
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <>
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="container mx-auto flex flex-1 items-center justify-center px-4 py-8">
          <div className="text-center">
            <h1 className="mb-4 text-3xl font-bold text-white">{webcam.name}</h1>
            <p className="text-gray-400">Cargando visor...</p>
          </div>
        </main>
        <Footer />
      </div>

      {/* Webcam Viewer */}
      {isViewerOpen && (
        <WebcamViewer
          isOpen={isViewerOpen}
          onClose={handleCloseViewer}
          initialWebcam={webcam}
          allWebcams={allWebcams}
          initialSnapshotId={snapshotId}
        />
      )}
    </>
  );
}
