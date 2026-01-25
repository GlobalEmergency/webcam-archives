import { NextRequest, NextResponse } from 'next/server';
import { WebcamRepository } from '../../../../../../lib/repositories/WebcamRepository';
import { getSignedS3Url } from '../../../../../../lib/s3';

const webcamRepository = new WebcamRepository();

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ webcamId: string }> }
) {
  try {
    const { webcamId } = await context.params;
    const searchParams = request.nextUrl.searchParams;
    const hoursParam = searchParams.get('hours');
    const snapshotId = searchParams.get('snapshotId');
    const limit = Math.min(parseInt(searchParams.get('limit') || '100'), 500);
    const offset = parseInt(searchParams.get('offset') || '0');

    // Calculate date range
    const endDate = new Date();
    let startDate: Date;

    if (hoursParam) {
      // If hours parameter is provided, use it to calculate start date
      const hours = parseInt(hoursParam);
      startDate = new Date(endDate.getTime() - hours * 60 * 60 * 1000);
    } else {
      // If no hours parameter, get all snapshots (set start date very far in the past)
      startDate = new Date('2000-01-01');
    }

    // Fetch snapshots from repository
    const { snapshots, total } = await webcamRepository.findSnapshotsInRange(
      webcamId,
      startDate,
      endDate,
      limit,
      offset
    );

    // If a specific snapshot ID is provided, find its position in the total list
    let snapshotPosition = null;
    if (snapshotId && offset === 0) {
      const positionData = await webcamRepository.findSnapshotPosition(
        webcamId,
        snapshotId,
        startDate,
        endDate
      );

      if (positionData) {
        snapshotPosition = positionData.position;
      }
    }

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
      snapshotPosition, // Include the position of the requested snapshot if found
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('API Error:', error);
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
