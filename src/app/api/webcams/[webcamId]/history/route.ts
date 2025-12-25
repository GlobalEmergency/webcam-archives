import { NextRequest, NextResponse } from 'next/server';
import { WebcamRepository } from '../../../../../../lib/repositories/WebcamRepository.js';
import { getSignedS3Url } from '../../../../../../lib/s3.js';

const webcamRepository = new WebcamRepository();

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ webcamId: string }> }
) {
  try {
    const { webcamId } = await context.params;
    const searchParams = request.nextUrl.searchParams;
    const hours = parseInt(searchParams.get('hours') || '24');
    const limit = Math.min(parseInt(searchParams.get('limit') || '100'), 500);
    const offset = parseInt(searchParams.get('offset') || '0');

    // Calculate date range (last N hours)
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - hours * 60 * 60 * 1000);

    // Fetch snapshots from repository
    const { snapshots, total } = await webcamRepository.findSnapshotsInRange(
      webcamId,
      startDate,
      endDate,
      limit,
      offset
    );

    // Generate signed URLs for all snapshots
    const snapshotsWithSignedUrls = await Promise.all(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      snapshots.map(async (snapshot: any) => {
        const keyToSign = snapshot.s3Key || snapshot.s3Url;
        const signedUrl = await getSignedS3Url(keyToSign);

        return {
          ...snapshot,
          s3Url: signedUrl || snapshot.s3Url,
        };
      })
    );

    return NextResponse.json({
      data: snapshotsWithSignedUrls,
      total,
      limit,
      offset,
      webcamId,
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('API Error:', error);
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
