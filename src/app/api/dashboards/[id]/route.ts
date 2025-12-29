import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getAuthUser } from '@/../lib/auth';
import { getSignedS3Url } from '@/../lib/s3';
import { z } from 'zod';

const prisma = new PrismaClient();

// Validation schema for updating dashboard
const updateDashboardSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(1000).optional().nullable(),
  isPublic: z.boolean().optional(),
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

// GET /api/dashboards/[id] - Get dashboard by ID or slug
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;

    // Try to find by ID first, then by slug
    let dashboard = await prisma.dashboard.findUnique({
      where: { id },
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
        where: { slug: id },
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
      return NextResponse.json({ error: 'Dashboard not found' }, { status: 404 });
    }

    // Check if dashboard is public or user is owner
    const user = getAuthUser(request);

    if (!dashboard.isPublic) {
      if (!user || dashboard.userId !== user.userId) {
        return NextResponse.json({ error: 'Dashboard not found' }, { status: 404 });
      }
    }

    // Sign S3 URLs for all snapshots
    const dashboardWithSignedUrls = {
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
    };

    return NextResponse.json(dashboardWithSignedUrls);
  } catch (error) {
    console.error('Error fetching dashboard:', error);
    return NextResponse.json({ error: 'Failed to fetch dashboard' }, { status: 500 });
  }
}

// PATCH /api/dashboards/[id] - Update dashboard
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = getAuthUser(request);

    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const { id } = await params;

    // Check if dashboard exists and user is owner
    const existingDashboard = await prisma.dashboard.findUnique({
      where: { id },
      select: { userId: true },
    });

    if (!existingDashboard) {
      return NextResponse.json({ error: 'Dashboard not found' }, { status: 404 });
    }

    if (existingDashboard.userId !== user.userId) {
      return NextResponse.json(
        { error: 'You do not have permission to update this dashboard' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const validatedData = updateDashboardSchema.parse(body);

    // If updating webcams, verify they exist
    if (validatedData.webcams) {
      const webcamIds = validatedData.webcams.map((w) => w.webcamId);
      const existingWebcams = await prisma.webcam.findMany({
        where: { id: { in: webcamIds } },
        select: { id: true },
      });

      if (existingWebcams.length !== webcamIds.length) {
        return NextResponse.json({ error: 'One or more webcams not found' }, { status: 400 });
      }

      // Delete existing webcam associations and create new ones
      await prisma.dashboardWebcam.deleteMany({
        where: { dashboardId: id },
      });
    }

    // Update dashboard
    const dashboard = await prisma.dashboard.update({
      where: { id },
      data: {
        ...(validatedData.title && { title: validatedData.title }),
        ...(validatedData.description !== undefined && {
          description: validatedData.description,
        }),
        ...(validatedData.isPublic !== undefined && {
          isPublic: validatedData.isPublic,
        }),
        ...(validatedData.webcams && {
          webcams: {
            create: validatedData.webcams.map((webcam, index) => ({
              webcamId: webcam.webcamId,
              position: webcam.position ?? index,
              gridX: webcam.gridX,
              gridY: webcam.gridY,
              gridW: webcam.gridW,
              gridH: webcam.gridH,
            })),
          },
        }),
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

    return NextResponse.json(dashboard);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.issues },
        { status: 400 }
      );
    }

    console.error('Error updating dashboard:', error);
    return NextResponse.json({ error: 'Failed to update dashboard' }, { status: 500 });
  }
}

// DELETE /api/dashboards/[id] - Delete dashboard
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = getAuthUser(request);

    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const { id } = await params;

    // Check if dashboard exists and user is owner
    const existingDashboard = await prisma.dashboard.findUnique({
      where: { id },
      select: { userId: true },
    });

    if (!existingDashboard) {
      return NextResponse.json({ error: 'Dashboard not found' }, { status: 404 });
    }

    if (existingDashboard.userId !== user.userId) {
      return NextResponse.json(
        { error: 'You do not have permission to delete this dashboard' },
        { status: 403 }
      );
    }

    // Delete dashboard (cascades to dashboard_webcams)
    await prisma.dashboard.delete({
      where: { id },
    });

    return NextResponse.json({ message: 'Dashboard deleted successfully' });
  } catch (error) {
    console.error('Error deleting dashboard:', error);
    return NextResponse.json({ error: 'Failed to delete dashboard' }, { status: 500 });
  }
}
