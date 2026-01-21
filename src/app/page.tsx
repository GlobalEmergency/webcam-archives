import Link from 'next/link';
import { WebcamGrid } from '@/components/webcam-grid';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { Metadata } from 'next';

export const dynamic = 'force-dynamic';

// Metadata for SEO
export async function generateMetadata(): Promise<Metadata> {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://webcam-archives.com';

  return {
    title: 'Webcam Archives - Monitoreo y Archivo de Webcams en Tiempo Real',
    description:
      'Plataforma para monitorear y archivar imágenes de webcams en tiempo real. Crea dashboards personalizados, visualiza feeds de cámaras en vivo y accede a instantáneas históricas para vigilancia y monitoreo de emergencias.',
    keywords: [
      'webcam',
      'monitoreo',
      'archivo',
      'dashboards',
      'cámara en vivo',
      'vigilancia',
      'emergencias',
      'protección civil',
      'CCTV',
      'snapshots',
      'tiempo real',
      'monitoreo ambiental',
    ],
    authors: [{ name: 'GlobalEmergency' }],
    creator: 'GlobalEmergency',
    openGraph: {
      type: 'website',
      locale: 'es_ES',
      url: baseUrl,
      siteName: 'Webcam Archives',
      title: 'Webcam Archives - Monitoreo y Archivo de Webcams en Tiempo Real',
      description:
        'Plataforma para monitorear y archivar imágenes de webcams. Crea dashboards personalizados con múltiples cámaras.',
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Webcam Archives - Monitoreo y Archivo de Webcams',
      description: 'Plataforma para monitorear y archivar imágenes de webcams en tiempo real.',
    },
    alternates: {
      canonical: baseUrl,
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function Home() {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://webcam-archives.com';

  // Structured data for SEO
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Webcam Archives',
    url: baseUrl,
    description: 'Plataforma para monitorear y archivar imágenes de webcams en tiempo real.',
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${baseUrl}/dashboards?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
    publisher: {
      '@type': 'Organization',
      name: 'GlobalEmergency',
      url: baseUrl,
    },
  };

  return (
    <>
      {/* Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      <div className="flex min-h-screen flex-col">
        <Header />

        <main className="container mx-auto px-4 py-4 sm:py-8">
          <WebcamGrid />
        </main>

        <Footer />
      </div>
    </>
  );
}
