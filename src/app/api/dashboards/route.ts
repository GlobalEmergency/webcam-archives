import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getAuthUser } from '@/../lib/auth';
import { getSignedS3Url } from '@/../lib/s3';
import { z } from 'zod';

const prisma = new PrismaClient();

// Helper function to generate SEO-friendly slug
function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Remove diacritics
    .replace(/[^\w\s-]/g, '') // Remove special characters
    .replace(/\s+/g, '-') // Replace spaces with hyphens
    .replace(/-+/g, '-') // Replace multiple hyphens with single
    .trim()
    .substring(0, 100); // Limit length
}

// Validation schema for creating dashboard
const createDashboardSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  webcams: z
    .array(
      z.object({
        webcamId: z.string(),
        position: z.number().int().min(0).optional(),
        gridX: z.number().int().min(0).default(0),
        gridY: z.number().int().min(0).default(0),
        gridW: z.number().int().min(1).max(12).default(1),
        gridH: z.number().int().min(1).max(12).default(1),
      })
    )
    .optional(),
});

// GET /api/dashboards - List all public dashboards
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 100);
    const offset = parseInt(searchParams.get('offset') || '0');

    const where = userId ? { userId, isPublic: true } : { isPublic: true };

    const [dashboards, total] = await Promise.all([
      prisma.dashboard.findMany({
        where,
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
          _count: {
            select: { webcams: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      prisma.dashboard.count({ where }),
    ]);

    // Sign S3 URLs for all snapshots
    const dashboardsWithSignedUrls = await Promise.all(
      dashboards.map(async (dashboard) => ({
        ...dashboard,
        webcams: await Promise.all(
          dashboard.webcams.map(async (dashboardWebcam) => ({
            ...dashboardWebcam,
            webcam: {
              ...dashboardWebcam.webcam,
              snapshots: await Promise.all(
                dashboardWebcam.webcam.snapshots.map(async (snapshot) => {
                  const keyToSign = snapshot.s3Key || snapshot.s3Url;
                  const signedUrl = await getSignedS3Url(keyToSign);
                  return {
                    ...snapshot,
                    s3Url: signedUrl || snapshot.s3Url,
                  };
                })
              ),
            },
          }))
        ),
      }))
    );

    return NextResponse.json({
      data: dashboardsWithSignedUrls,
      total,
      limit,
      offset,
    });
  } catch (error) {
    console.error('Error fetching dashboards:', error);
    return NextResponse.json({ error: 'Failed to fetch dashboards' }, { status: 500 });
  }
}

// POST /api/dashboards - Create new dashboard
export async function POST(request: NextRequest) {
  try {
    const user = getAuthUser(request);

    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await request.json();
    const validatedData = createDashboardSchema.parse(body);

    // Generate unique slug
    const slug = generateSlug(validatedData.title);
    let slugSuffix = 0;
    let uniqueSlug = slug;

    // Check if slug exists and make it unique
    while (await prisma.dashboard.findUnique({ where: { slug: uniqueSlug } })) {
      slugSuffix++;
      uniqueSlug = `${slug}-${slugSuffix}`;
    }

    // Verify all webcams exist
    if (validatedData.webcams && validatedData.webcams.length > 0) {
      const webcamIds = validatedData.webcams.map((w) => w.webcamId);
      const existingWebcams = await prisma.webcam.findMany({
        where: { id: { in: webcamIds } },
        select: { id: true },
      });

      if (existingWebcams.length !== webcamIds.length) {
        return NextResponse.json({ error: 'One or more webcams not found' }, { status: 400 });
      }
    }

    // Create dashboard with webcams
    const dashboard = await prisma.dashboard.create({
      data: {
        title: validatedData.title,
        slug: uniqueSlug,
        description: validatedData.description,
        userId: user.userId,
        webcams: validatedData.webcams
          ? {
              create: validatedData.webcams.map((webcam, index) => ({
                webcamId: webcam.webcamId,
                position: webcam.position ?? index,
                gridX: webcam.gridX,
                gridY: webcam.gridY,
                gridW: webcam.gridW,
                gridH: webcam.gridH,
              })),
            }
          : undefined,
      },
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

    return NextResponse.json(dashboard, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.issues },
        { status: 400 }
      );
    }

    console.error('Error creating dashboard:', error);
    return NextResponse.json({ error: 'Failed to create dashboard' }, { status: 500 });
  }
}
