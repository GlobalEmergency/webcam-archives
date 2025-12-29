import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma.js';
import { imageUrlService } from '../../../../lib/services/ImageUrlService.js';
import { schemas } from '../../../../lib/middleware.js';
import { requireAdmin } from '../../../../lib/auth-middleware';

export async function GET() {
  try {
    const webcams = await prisma.webcam.findMany({
      where: { active: true },
      include: {
        snapshots: {
          orderBy: { capturedAt: 'desc' },
          take: 1,
        },
      },
    });

    // Sign all S3/CloudFront URLs using centralized service
    const webcamsWithSignedUrls = await imageUrlService.signWebcamsUrls(webcams);

    return NextResponse.json(webcamsWithSignedUrls, {
      headers: {
        'Cache-Control': 'public, max-age=300, s-maxage=300, stale-while-revalidate=600',
      },
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('API Error:', error);
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  // Require admin role
  const authError = requireAdmin(request);
  if (authError) {
    return authError;
  }

  try {
    const body = await request.json();
    const validation = schemas.addWebcam.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error: 'Validation failed',
          details: validation.error.issues,
        },
        { status: 400 }
      );
    }

    const { name, url, refreshRate } = validation.data;

    const webcam = await prisma.webcam.upsert({
      where: { url },
      update: {
        name,
        refreshRate: refreshRate || 900,
        active: true,
      },
      create: {
        name,
        url,
        refreshRate: refreshRate || 900,
      },
    });

    return NextResponse.json(webcam, { status: 201 });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('API Error:', error);
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
