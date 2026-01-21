import type { Metadata } from 'next';
import { Providers } from '@/components/providers';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || 'https://webcam-archives.com'),
  title: {
    default: 'Webcam Archives - Monitoreo y Archivo de Webcams en Tiempo Real',
    template: '%s | Webcam Archives',
  },
  description:
    'Plataforma para monitorear y archivar imágenes de webcams en tiempo real. Crea dashboards personalizados con múltiples cámaras, visualiza feeds en vivo y accede a instantáneas históricas.',
  applicationName: 'Webcam Archives',
  keywords: [
    'webcam',
    'monitoreo',
    'archivo',
    'dashboard',
    'cámara en vivo',
    'snapshot',
    'vigilancia',
    'CCTV',
    'archivo de cámaras',
    'protección civil',
    'emergencias',
    'monitoreo ambiental',
  ],
  authors: [{ name: 'GlobalEmergency' }],
  creator: 'GlobalEmergency',
  openGraph: {
    type: 'website',
    locale: 'es_ES',
    url: process.env.NEXT_PUBLIC_BASE_URL || 'https://webcam-archives.com',
    siteName: 'Webcam Archives',
    title: 'Webcam Archives - Monitoreo y Archivo de Webcams en Tiempo Real',
    description:
      'Plataforma para monitorear y archivar imágenes de webcams. Crea dashboards personalizados con múltiples cámaras.',
    images: [],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Webcam Archives - Monitoreo y Archivo de Webcams',
    description: 'Plataforma para monitorear y archivar imágenes de webcams en tiempo real.',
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
    // other: 'your-other-verification-code',
  },
  other: {
    'theme-color': '#6b21a8', // purple-800 to match the design
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <head>
        {/* Google Analytics */}
        <script async src="https://www.googletagmanager.com/gtag/js?id=G-QLPQ020F6L"></script>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', 'G-QLPQ020F6L');
            `,
          }}
        />
      </head>
      <body className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
