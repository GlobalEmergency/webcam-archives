import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import DashboardView from '@/components/dashboard-view';
import { prisma } from '@/lib/prisma';
import { transformSnapshotsArray } from '@/lib/utils/cdn';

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
    try {
        // Try to find by ID first, then by slug
        let dashboard = await prisma.dashboard.findUnique({
            where: { id: slug },
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
                webcams: {
                    include: {
                        webcam: {
                            include: {
                                snapshots: {
                                    orderBy: { capturedAt: 'desc' },
                                    take: 1,
                                },
                            },
                        },
                    },
                    orderBy: { position: 'asc' },
                },
            },
        });

        // If not found by ID, try slug
        if (!dashboard) {
            dashboard = await prisma.dashboard.findUnique({
                where: { slug },
                include: {
                    user: {
                        select: {
                            id: true,
                            name: true,
                            email: true,
                        },
                    },
                    webcams: {
                        include: {
                            webcam: {
                                include: {
                                    snapshots: {
                                        orderBy: { capturedAt: 'desc' },
                                        take: 1,
                                    },
                                },
                            },
                        },
                        orderBy: { position: 'asc' },
                    },
                },
            });
        }

        if (!dashboard) {
            return null;
        }

        // Only return public dashboards (no auth check in server component)
        if (!dashboard.isPublic) {
            return null;
        }

        // Transform S3 URLs to CloudFront URLs
        const dashboardWithCDN = {
            ...dashboard,
            webcams: dashboard.webcams.map((webcam) => ({
                ...webcam,
                webcam: {
                    ...webcam.webcam,
                    snapshots: transformSnapshotsArray(webcam.webcam.snapshots),
                },
            })),
        };

        return dashboardWithCDN;
    } catch (error) {
        console.error('Error fetching dashboard:', error);
        return null;
    }
}

// Generate metadata for SEO
export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string[] }>;
}): Promise<Metadata> {
    const { slug } = await params;
    const slugString = slug.join('/');
    const dashboard = await getDashboard(slugString);

    if (!dashboard) {
        return {
            title: 'Dashboard Not Found',
        };
    }

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://webcam-archives.com';
    const dashboardUrl = `${baseUrl}/dashboards/${slugString}`;

    // Get first webcam snapshot for OG image
    const firstSnapshot = dashboard.webcams[0]?.webcam?.snapshots?.[0];
    const ogImage = firstSnapshot?.s3Url;

    // Build more descriptive description
    const webcamNames = dashboard.webcams.map((w) => w.webcam.name).slice(0, 3);
    const webcamList = webcamNames.join(', ');
    const moreWebcams = dashboard.webcams.length > 3 ? ` y ${dashboard.webcams.length - 3} más` : '';

    const enhancedDescription =
        dashboard.description ||
        `Dashboard de monitoreo en tiempo real con ${dashboard.webcams.length} webcams: ${webcamList}${moreWebcams}. Visualiza imágenes actualizadas y accede al historial de snapshots.`;

    // Build comprehensive keywords
    const keywords = [
        'webcam',
        'dashboard',
        'monitoreo en vivo',
        'cámara en tiempo real',
        'vigilancia',
        dashboard.title,
        slugString,
        ...dashboard.webcams.map((w) => w.webcam.name),
        'protección civil',
        'emergencias',
        'archivo de imágenes',
    ];

    return {
        title: `${dashboard.title} - Dashboard de Webcams`,
        description: enhancedDescription,
        keywords,
        authors: [{ name: dashboard.user.name || dashboard.user.email }],
        openGraph: {
            title: dashboard.title,
            description: enhancedDescription,
            url: dashboardUrl,
            type: 'website',
            locale: 'es_ES',
            siteName: 'Webcam Archives',
            images: ogImage
                ? [
                    {
                        url: ogImage,
                        width: 1200,
                        height: 630,
                        alt: `Snapshot de ${dashboard.webcams[0]?.webcam?.name || 'webcam'}`,
                    },
                ]
                : [],
        },
        twitter: {
            card: 'summary_large_image',
            title: dashboard.title,
            description: enhancedDescription,
            images: ogImage ? [ogImage] : [],
        },
        alternates: {
            canonical: dashboardUrl,
        },
        robots: {
            index: dashboard.isPublic,
            follow: dashboard.isPublic,
        },
    };
}

export default async function DashboardPage({ params }: { params: Promise<{ slug: string[] }> }) {
    const { slug } = await params;
    const slugString = slug.join('/');
    const dashboard = await getDashboard(slugString);

    if (!dashboard) {
        notFound();
    }

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://webcam-archives.com';
    const dashboardUrl = `${baseUrl}/dashboards/${slugString}`;

    // Structured data for SEO
    const structuredData = {
        '@context': 'https://schema.org',
        '@graph': [
            // ItemList for webcams
            {
                '@type': 'ItemList',
                name: dashboard.title,
                description: dashboard.description || `Dashboard con ${dashboard.webcams.length} webcams`,
                numberOfItems: dashboard.webcams.length,
                itemListElement: dashboard.webcams.map((dw, index) => ({
                    '@type': 'ListItem',
                    position: index + 1,
                    item: {
                        '@type': 'ImageObject',
                        name: dw.webcam.name,
                        url: dw.webcam.url,
                        contentUrl: dw.webcam.snapshots?.[0]?.s3Url,
                        dateCreated: dw.webcam.snapshots?.[0]?.capturedAt,
                    },
                })),
            },
            // BreadcrumbList for navigation
            {
                '@type': 'BreadcrumbList',
                itemListElement: [
                    {
                        '@type': 'ListItem',
                        position: 1,
                        name: 'Inicio',
                        item: baseUrl,
                    },
                    {
                        '@type': 'ListItem',
                        position: 2,
                        name: 'Dashboards',
                        item: `${baseUrl}/dashboards`,
                    },
                    {
                        '@type': 'ListItem',
                        position: 3,
                        name: dashboard.title,
                        item: dashboardUrl,
                    },
                ],
            },
        ],
    };

    return (
        <>
            {/* Structured Data */}
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
            />

            <DashboardView dashboard={dashboard} />
        </>
    );
}
