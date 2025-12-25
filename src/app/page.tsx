import { WebcamGrid } from '@/components/webcam-grid';
import { AddWebcamButton } from '@/components/add-webcam-button';

export const dynamic = 'force-dynamic';

export default async function Home() {
  return (
    <main className="container mx-auto px-4 py-8">
      <header className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2">Webcam Archives</h1>
            <p className="text-gray-300">Monitor and archive webcam snapshots</p>
          </div>
          <AddWebcamButton />
        </div>
      </header>

      <WebcamGrid />
    </main>
  );
}
