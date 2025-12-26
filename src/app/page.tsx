import { WebcamGrid } from '@/components/webcam-grid';
import { AddWebcamButton } from '@/components/add-webcam-button';
import { AuthButton } from '@/components/auth-button';

export const dynamic = 'force-dynamic';

export default async function Home() {
  return (
    <main className="container mx-auto px-4 py-4 sm:py-8">
      <header className="mb-6 sm:mb-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="mb-1 text-3xl font-bold text-white sm:mb-2 sm:text-4xl">
              Webcam Archives
            </h1>
            <p className="text-sm text-gray-300 sm:text-base">
              Monitor and archive webcam snapshots
            </p>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <AddWebcamButton />
            <AuthButton />
          </div>
        </div>
      </header>

      <WebcamGrid />
    </main>
  );
}
