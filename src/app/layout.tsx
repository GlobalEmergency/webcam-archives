import type { Metadata } from 'next';
import { Providers } from '@/components/providers';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Webcam Archives - Live Webcam Monitoring & Dashboards',
    template: '%s | Webcam Archives',
  },
  description:
    'Monitor and archive webcam snapshots. Create custom dashboards with multiple webcams. View live camera feeds and historical snapshots.',
  keywords: [
    'webcam',
    'monitoring',
    'archive',
    'dashboard',
    'live camera',
    'snapshot',
    'surveillance',
    'CCTV',
    'camera archive',
  ],
  authors: [{ name: 'Webcam Archives' }],
  creator: 'Webcam Archives',
  openGraph: {
    type: 'website',
    locale: 'es_ES',
    url: process.env.NEXT_PUBLIC_BASE_URL || 'https://webcam-archives.com',
    siteName: 'Webcam Archives',
    title: 'Webcam Archives - Live Webcam Monitoring & Dashboards',
    description:
      'Monitor and archive webcam snapshots. Create custom dashboards with multiple webcams.',
    images: [],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Webcam Archives - Live Webcam Monitoring & Dashboards',
    description:
      'Monitor and archive webcam snapshots. Create custom dashboards with multiple webcams.',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  verification: {
    // Add your verification codes here when you have them
    // google: 'your-google-verification-code',
    // yandex: 'your-yandex-verification-code',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
