import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, isAdmin } from './auth';

/**
 * Middleware to require authentication
 */
export function requireAuth(request: NextRequest): NextResponse | null {
  const user = getAuthUser(request);

  if (!user) {
    return NextResponse.json(
      { error: 'Authentication required' },
      { status: 401 }
    );
  }

  return null;
}

/**
 * Middleware to require admin role
 */
export function requireAdmin(request: NextRequest): NextResponse | null {
  const user = getAuthUser(request);

  if (!user) {
    return NextResponse.json(
      { error: 'Authentication required' },
      { status: 401 }
    );
  }

  if (!isAdmin(user)) {
    return NextResponse.json(
      { error: 'Admin access required' },
      { status: 403 }
    );
  }

  return null;
}

/**
 * Helper to get authenticated user from request
 */
export function getAuthenticatedUser(request: NextRequest) {
  return getAuthUser(request);
}
