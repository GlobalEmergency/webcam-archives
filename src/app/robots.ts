import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://webcam-archives.com';

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/dashboards/my', '/dashboards/new'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
