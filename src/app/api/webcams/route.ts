import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSignedS3Url } from '../../../../lib/s3';
import { schemas } from '../../../../lib/middleware';
import { requireAdmin } from '../../../../lib/auth-middleware';
import { Webcam, Snapshot, Prisma } from '@prisma/client';

// Default pagination values
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 500;

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;

    // Parse pagination and filter parameters
    const limit = Math.min(
      parseInt(searchParams.get('limit') || String(DEFAULT_LIMIT)),
      MAX_LIMIT
    );
    const offset = parseInt(searchParams.get('offset') || '0');
    const activeParam = searchParams.get('active');
    const search = searchParams.get('search');
    const owner = searchParams.get('owner');

    // Build where clause
    const where: Prisma.WebcamWhereInput = {};

    // Filter by active status (default to true for backwards compatibility)
    if (activeParam === 'false') {
      where.active = false;
    } else if (activeParam === 'all') {
      // No filter - return all webcams
    } else {
      // Default: only active webcams
      where.active = true;
    }

    // Filter by search term (name or url)
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { url: { contains: search, mode: 'insensitive' } },
        { externalId: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Filter by owner
    if (owner) {
      where.owner = { contains: owner, mode: 'insensitive' };
    }

    // Execute count and find in parallel
    const [webcams, total] = await Promise.all([
      prisma.webcam.findMany({
        where,
        include: {
          snapshots: {
            orderBy: { capturedAt: 'desc' },
            take: 1,
          },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      prisma.webcam.count({ where }),
    ]);

    // Transform S3 URLs to signed URLs (or CloudFront URLs if configured)
    const webcamsWithSignedUrls = await Promise.all(
      webcams.map(async (webcam: Webcam & { snapshots: Snapshot[] }) => {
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

    return NextResponse.json({
      data: webcamsWithSignedUrls,
      pagination: {
        total,
        limit,
        offset,
        hasMore: offset + limit < total,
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

    const {
      externalId,
      name,
      url,
      refreshRate,
      sponsorName,
      sponsorUrl,
      owner,
      ownerUrl,
      timezone,
      ocrEnabled,
      latitude,
      longitude,
    } = validation.data;

    const webcam = await prisma.webcam.upsert({
      where: { url },
      update: {
        externalId: externalId || null,
        name,
        refreshRate: refreshRate || 900,
        active: true,
        sponsorName: sponsorName || null,
        sponsorUrl: sponsorUrl || null,
        owner: owner || null,
        ownerUrl: ownerUrl || null,
        timezone: timezone || 'Europe/Madrid',
        ocrEnabled: ocrEnabled || false,
        latitude: latitude ?? null,
        longitude: longitude ?? null,
      },
      create: {
        externalId: externalId || null,
        name,
        url,
        refreshRate: refreshRate || 900,
        sponsorName: sponsorName || null,
        sponsorUrl: sponsorUrl || null,
        owner: owner || null,
        ownerUrl: ownerUrl || null,
        timezone: timezone || 'Europe/Madrid',
        ocrEnabled: ocrEnabled || false,
        latitude: latitude ?? null,
        longitude: longitude ?? null,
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
