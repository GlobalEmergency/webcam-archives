import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import DashboardView from '@/components/dashboard-view';

// Type definitions
interface DashboardWebcam {
  id: string;
  webcamId: string;
  position: number;
  gridX: number;
  gridY: number;
  gridW: number;
  gridH: number;
  webcam: {
    id: string;
    name: string;
    url: string;
    refreshRate: number;
    active: boolean;
    createdAt: string;
    snapshots: Array<{
      id: string;
      s3Url: string;
      capturedAt: string;
      detectedDatetime: string | null;
    }>;
  };
}

interface Dashboard {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  userId: string;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    name: string | null;
    email: string;
  };
  webcams: DashboardWebcam[];
}

async function getDashboard(slug: string): Promise<Dashboard | null> {
  // In server-side rendering, use the internal API URL
  // In production, use the public base URL
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ||
    (typeof window === 'undefined'
      ? process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : 'http://localhost:3001'  // Match the actual dev server port
      : '');

  try {
    const res = await fetch(`${baseUrl}/api/dashboards/${slug}`, {
      cache: 'no-store',
    });

    if (!res.ok) {
      return null;
    }

    return res.json();
  } catch (error) {
    console.error('Error fetching dashboard:', error);
    return null;
  }
}

// Generate metadata for SEO
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const dashboard = await getDashboard(slug);

  if (!dashboard) {
    return {
      title: 'Dashboard Not Found',
    };
  }

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';
  const dashboardUrl = `${baseUrl}/dashboards/${slug}`;

  // Get first webcam snapshot for OG image
  const firstSnapshot = dashboard.webcams[0]?.webcam?.snapshots?.[0];
  const ogImage = firstSnapshot?.s3Url;

  return {
    title: `${dashboard.title} - Webcam Dashboard`,
    description:
      dashboard.description || `View ${dashboard.webcams.length} live webcams on this dashboard`,
    keywords: [
      'webcam',
      'dashboard',
      'live camera',
      'monitoring',
      dashboard.title,
      ...dashboard.webcams.map((w) => w.webcam.name),
    ],
    authors: [{ name: dashboard.user.name || dashboard.user.email }],
    openGraph: {
      title: dashboard.title,
      description: dashboard.description || `Dashboard with ${dashboard.webcams.length} webcams`,
      url: dashboardUrl,
      type: 'website',
      images: ogImage ? [{ url: ogImage }] : [],
    },
    twitter: {
      card: 'summary_large_image',
      title: dashboard.title,
      description: dashboard.description || `Dashboard with ${dashboard.webcams.length} webcams`,
      images: ogImage ? [ogImage] : [],
    },
    alternates: {
      canonical: dashboardUrl,
    },
  };
}

export default async function DashboardPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const dashboard = await getDashboard(slug);

  if (!dashboard) {
    notFound();
  }

  return <DashboardView dashboard={dashboard} />;
}
