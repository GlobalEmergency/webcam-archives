import { NextRequest, NextResponse } from 'next/server';
import { WebcamRepository } from '../../../../../../lib/repositories/WebcamRepository';
import { s3Service } from '../../../../../../lib/s3';
import { imageProcessorService } from '../../../../../../lib/imageProcessor';
import { webcamFetcher } from '../../../../../../lib/fetchers/WebcamFetcher';
import { CaptureSnapshotUseCase } from '../../../../../../lib/use-cases/CaptureSnapshotUseCase';
import { getSignedS3Url } from '../../../../../../lib/s3';
import { schemas } from '../../../../../../lib/middleware';
import { requireAdmin } from '../../../../../../lib/auth-middleware';

export const maxDuration = 30;

// Dependency Injection following SOLID principles
const webcamRepository = new WebcamRepository();
const captureSnapshotUseCase = new CaptureSnapshotUseCase(
  webcamRepository,
  s3Service,
  imageProcessorService,
  webcamFetcher
);

export async function POST(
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

    const snapshot = await captureSnapshotUseCase.execute(webcamId);

    if (!snapshot) {
      return NextResponse.json({ error: 'Duplicate snapshot' }, { status: 200 });
    }

    // Generate signed URL for the response
    const keyToSign = snapshot.s3Key || snapshot.s3Url;
    const signedUrl = await getSignedS3Url(keyToSign);

    if (signedUrl) {
      snapshot.s3Url = signedUrl;
    }

    return NextResponse.json(snapshot, { status: 201 });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Capture error:', error);
    }

    if (error instanceof Error && error.message.includes('not found')) {
      return NextResponse.json({ error: 'Webcam not found' }, { status: 404 });
    }

    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
