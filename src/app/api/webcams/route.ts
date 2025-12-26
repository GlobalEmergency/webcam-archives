import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma.js';
import { getSignedS3Url } from '../../../../lib/s3.js';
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

    const webcamsWithSignedUrls = await Promise.all(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      webcams.map(async (webcam: any) => {
        if (webcam.snapshots && webcam.snapshots.length > 0) {
          const snapshot = webcam.snapshots[0];
          const keyToSign = snapshot.s3Key || snapshot.s3Url;
          const signedUrl = await getSignedS3Url(keyToSign);

          if (signedUrl) {
            return {
              ...webcam,
              snapshots: [
                {
                  ...snapshot,
                  s3Url: signedUrl,
                },
              ],
            };
          }
        }
        return webcam;
      })
    );

    return NextResponse.json(webcamsWithSignedUrls);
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
