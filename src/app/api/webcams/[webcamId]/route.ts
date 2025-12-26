import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../../lib/prisma.js';
import { requireAdmin } from '../../../../../lib/auth-middleware';
import { schemas } from '../../../../../lib/middleware.js';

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

    const body = await request.json();

    // Update webcam
    const webcam = await prisma.webcam.update({
      where: { id: webcamId },
      data: {
        ...(body.name && { name: body.name }),
        ...(body.url && { url: body.url }),
        ...(body.refreshRate !== undefined && { refreshRate: body.refreshRate }),
        ...(body.active !== undefined && { active: body.active }),
      },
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
