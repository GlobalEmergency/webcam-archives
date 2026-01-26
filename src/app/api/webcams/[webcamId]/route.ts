import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '../../../../../lib/auth-middleware';
import { schemas } from '../../../../../lib/middleware';
import { getImageUrl } from '@/lib/utils/cdn';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ webcamId: string }> }
) {
  try {
    const { webcamId } = await params;

    // Validate webcamId format
    const validation = schemas.webcamId.safeParse(webcamId);
    if (!validation.success) {
      return NextResponse.json(
        {
          error: 'Invalid webcam ID format',
          details: validation.error.issues,
        },
        { status: 400 }
      );
    }

    // Fetch webcam with latest snapshot
    const webcam = await prisma.webcam.findUnique({
      where: { id: webcamId },
      include: {
        snapshots: {
          orderBy: { capturedAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!webcam) {
      return NextResponse.json({ error: 'Webcam not found' }, { status: 404 });
    }

    // Transform S3 URLs to CloudFront URLs
    const transformedWebcam = {
      ...webcam,
      createdAt: webcam.createdAt.toISOString(),
      snapshots: webcam.snapshots.map((snapshot) => ({
        ...snapshot,
        s3Url: getImageUrl(snapshot.s3Url),
        capturedAt: snapshot.capturedAt.toISOString(),
      })),
    };

    return NextResponse.json(transformedWebcam);
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('GET error:', error);
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ webcamId: string }> }
) {
  // Require admin role
  const authError = requireAdmin(request);
  if (authError) {
    return authError;
  }

  try {
    const { webcamId } = await params;

    // Validate webcamId format
    const validation = schemas.webcamId.safeParse(webcamId);
    if (!validation.success) {
      return NextResponse.json(
        {
          error: 'Invalid webcam ID format',
          details: validation.error.issues,
        },
        { status: 400 }
      );
    }

    // Check if webcam exists
    const webcam = await prisma.webcam.findUnique({
      where: { id: webcamId },
    });

    if (!webcam) {
      return NextResponse.json({ error: 'Webcam not found' }, { status: 404 });
    }

    // Delete webcam (cascades to snapshots)
    await prisma.webcam.delete({
      where: { id: webcamId },
    });

    return NextResponse.json({ message: 'Webcam deleted successfully' });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Delete error:', error);
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ webcamId: string }> }
) {
  // Require admin role
  const authError = requireAdmin(request);
  if (authError) {
    return authError;
  }

  try {
    const { webcamId } = await params;

    // Validate webcamId format
    const idValidation = schemas.webcamId.safeParse(webcamId);
    if (!idValidation.success) {
      return NextResponse.json(
        {
          error: 'Invalid webcam ID format',
          details: idValidation.error.issues,
        },
        { status: 400 }
      );
    }

    const body = await request.json();

    // Validate body with updateWebcam schema
    const validation = schemas.updateWebcam.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          error: 'Validation failed',
          details: validation.error.issues,
        },
        { status: 400 }
      );
    }

    // Build update data with only provided fields
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const updateData: any = {};
    if (validation.data.externalId !== undefined)
      updateData.externalId = validation.data.externalId;
    if (validation.data.name !== undefined) updateData.name = validation.data.name;
    if (validation.data.url !== undefined) updateData.url = validation.data.url;
    if (validation.data.refreshRate !== undefined)
      updateData.refreshRate = validation.data.refreshRate;
    if (validation.data.sponsorName !== undefined)
      updateData.sponsorName = validation.data.sponsorName;
    if (validation.data.sponsorUrl !== undefined)
      updateData.sponsorUrl = validation.data.sponsorUrl;
    if (validation.data.owner !== undefined) updateData.owner = validation.data.owner;
    if (validation.data.ownerUrl !== undefined) updateData.ownerUrl = validation.data.ownerUrl;
    if (validation.data.active !== undefined) updateData.active = validation.data.active;
    if (validation.data.timezone !== undefined) updateData.timezone = validation.data.timezone;
    if (validation.data.ocrEnabled !== undefined)
      updateData.ocrEnabled = validation.data.ocrEnabled;
    if (validation.data.latitude !== undefined) updateData.latitude = validation.data.latitude;
    if (validation.data.longitude !== undefined) updateData.longitude = validation.data.longitude;

    // Update webcam
    const webcam = await prisma.webcam.update({
      where: { id: webcamId },
      data: updateData,
    });

    return NextResponse.json(webcam);
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Update error:', error);
    }

    if (error instanceof Error && error.message.includes('not found')) {
      return NextResponse.json({ error: 'Webcam not found' }, { status: 404 });
    }

    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
