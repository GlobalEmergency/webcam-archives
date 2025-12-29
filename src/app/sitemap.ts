import { MetadataRoute } from 'next';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://webcam-archives.com';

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

  // Fetch all public dashboards
  try {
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

    return [...staticPages, ...dashboardPages];
  } catch (error) {
    console.error('Error generating sitemap:', error);
    return staticPages;
  } finally {
    await prisma.$disconnect();
  }
}
