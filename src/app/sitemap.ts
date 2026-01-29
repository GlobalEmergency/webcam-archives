import { MetadataRoute } from 'next';
import { prisma } from '@/lib/prisma';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Asegurar que baseUrl no termine con /
  const rawBaseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://webcam-archives.com';
  const baseUrl = rawBaseUrl.endsWith('/') ? rawBaseUrl.slice(0, -1) : rawBaseUrl;

  // Static pages
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'hourly',
      priority: 1,
    },
    {
      url: `${baseUrl}/dashboards`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.8,
    },
  ];

  try {
    // Fetch all public dashboards
    const dashboards = await prisma.dashboard.findMany({
      where: { isPublic: true },
      select: {
        slug: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: 'desc' },
    });

    const dashboardPages: MetadataRoute.Sitemap = dashboards.map((dashboard) => ({
      url: `${baseUrl}/dashboards/${dashboard.slug}`,
      lastModified: dashboard.updatedAt,
      changeFrequency: 'daily',
      priority: 0.7,
    }));

    // Fetch all active webcams
    const webcams = await prisma.webcam.findMany({
      where: { active: true },
      select: {
        id: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    const webcamPages: MetadataRoute.Sitemap = webcams.map((webcam) => ({
      url: `${baseUrl}/webcam/${webcam.id}`,
      lastModified: webcam.createdAt,
      changeFrequency: 'daily',
      priority: 0.6,
    }));

    return [...staticPages, ...dashboardPages, ...webcamPages];
  } catch (error) {
    console.error('Error generating sitemap:', error);
    return staticPages;
  }
}
