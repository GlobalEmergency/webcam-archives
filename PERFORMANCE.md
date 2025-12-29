# Performance Optimization Guide

This document outlines all performance optimizations implemented in the Webcam Archives system, covering backend, frontend, caching strategies, and best practices.

## Table of Contents

- [Backend Optimizations](#backend-optimizations)
- [Frontend Optimizations](#frontend-optimizations)
- [Caching Strategy](#caching-strategy)
- [Database Optimizations](#database-optimizations)
- [Monitoring and Metrics](#monitoring-and-metrics)

---

## Backend Optimizations

### 1. URL Signing Cache (LRU Cache)

**Impact:** 80-90% reduction in URL signing operations

The system implements an intelligent LRU (Least Recently Used) cache for signed S3/CloudFront URLs:

**Location:** `lib/s3.js`

```javascript
import { LRUCache } from 'lru-cache';

const urlCache = new LRUCache({
  max: 10000,              // Maximum 10,000 URLs in cache
  ttl: 1000 * 60 * 50,     // Default TTL: 50 minutes
  updateAgeOnGet: false,   // Don't reset TTL on cache hits
  updateAgeOnHas: false,
});
```

**Cache Strategy:**

- **CloudFront URLs:** Cached for 24 hours (they never change)
  ```javascript
  urlCache.set(cacheKey, cloudFrontUrl, { ttl: 1000 * 60 * 60 * 24 });
  ```

- **S3 Signed URLs:** Cached for 50 minutes (signed for 60 minutes, leaving 10min buffer)
  ```javascript
  urlCache.set(cacheKey, signedUrl, { ttl: 1000 * 60 * 50 });
  ```

**Benefits:**
- First request: Signs URL and caches result
- Subsequent requests: Returns cached URL instantly
- Automatic expiration prevents stale URLs
- Memory-efficient with LRU eviction policy

### 2. Centralized Image URL Service

**Location:** `lib/services/ImageUrlService.js`

Following SOLID principles (Single Responsibility Principle), all image URL generation is centralized:

```javascript
export class ImageUrlService {
  async signSnapshotUrl(snapshot)      // Sign single snapshot
  async signSnapshotUrls(snapshots)    // Sign multiple snapshots (parallel)
  async signWebcamUrls(webcam)         // Sign webcam with snapshots
  async signWebcamsUrls(webcams)       // Sign multiple webcams (parallel)
  async signDashboardUrls(dashboard)   // Sign dashboard (nested structure)
  async signDashboardsUrls(dashboards) // Sign multiple dashboards (parallel)
}
```

**Benefits:**
- Single source of truth for URL generation
- Easier to maintain and update
- Automatic batching with `Promise.all()`
- Consistent behavior across all endpoints

### 3. Prisma Client Singleton

**Issue:** Creating new PrismaClient instances causes connection pool exhaustion

**Solution:** Use singleton pattern

```typescript
// WRONG ❌
const prisma = new PrismaClient();

// CORRECT ✅
import { prisma } from '@/../lib/prisma';
```

**Files Updated:**
- `src/app/api/dashboards/route.ts`
- `src/app/api/dashboards/[id]/route.ts`

### 4. Optimized Database Queries

#### Combined ID/Slug Lookup

**Before (2 queries):**
```typescript
let dashboard = await prisma.dashboard.findUnique({ where: { id } });
if (!dashboard) {
  dashboard = await prisma.dashboard.findUnique({ where: { slug: id } });
}
```

**After (1 query):**
```typescript
const dashboard = await prisma.dashboard.findFirst({
  where: { OR: [{ id }, { slug: id }] }
});
```

**Impact:** 50% reduction in queries for slug-based lookups

#### Shared Include Structures

Extract repeated Prisma include objects to constants:

```typescript
const dashboardInclude = {
  user: { select: { id: true, name: true, email: true } },
  webcams: {
    include: {
      webcam: {
        include: {
          snapshots: { orderBy: { capturedAt: 'desc' }, take: 1 }
        }
      }
    },
    orderBy: { position: 'asc' }
  }
};
```

**Benefits:**
- Reduces code duplication
- Ensures consistent data fetching
- Easier to update includes across endpoints

### 5. HTTP Cache Headers

All public GET endpoints return proper cache headers for CDN/edge caching:

```typescript
return NextResponse.json(data, {
  headers: {
    'Cache-Control': 'public, max-age=300, s-maxage=300, stale-while-revalidate=600'
  }
});
```

**Cache Policy Breakdown:**
- `public`: Response can be cached by any cache
- `max-age=300`: Browser caches for 5 minutes
- `s-maxage=300`: CDN caches for 5 minutes
- `stale-while-revalidate=600`: Serve stale content for 10 minutes while revalidating

**Endpoints with cache headers:**
- `GET /api/dashboards`
- `GET /api/dashboards/[id]`
- `GET /api/webcams`

---

## Frontend Optimizations

### 1. Next.js Image Optimization

**Issue:** `unoptimized` flag disabled all Next.js Image optimizations

**Solution:** Removed `unoptimized` flag from all Image components

**Files Updated:**
- `src/components/webcam-viewer.tsx`
- `src/components/dashboard-list.tsx`
- `src/components/dashboard-editor.tsx`
- `src/components/my-dashboards.tsx`
- `src/components/webcam-card.tsx`

**Benefits:**
- Automatic image format conversion (WebP, AVIF)
- Responsive image srcsets
- Lazy loading for off-screen images
- Blur placeholder support
- Reduced bandwidth usage

### 2. Incremental Updates Instead of Full Page Reload

**Issue:** `window.location.reload()` causes full page refresh, losing state

**Solution:** Use Next.js `router.refresh()` for server-side data updates

**Before:**
```typescript
window.location.reload(); // Full page reload
```

**After:**
```typescript
import { useRouter } from 'next/navigation';
const router = useRouter();
router.refresh(); // Re-fetch server components only
```

**Files Updated:**
- `src/components/dashboard-view.tsx` - Auto-refresh every 5 minutes
- `src/components/auth-button.tsx` - After logout
- `src/components/add-webcam-button.tsx` - After adding webcam
- `src/components/auth-modal.tsx` - After login/register

**Benefits:**
- Preserves client-side state
- Faster updates (no full page load)
- Better user experience
- Maintains scroll position

### 3. React Component Optimization

#### Memoization

Components are wrapped with `React.memo()` to prevent unnecessary re-renders:

```typescript
export const WebcamCard = React.memo(({ webcam, onImageClick }) => {
  // Component implementation
});
```

**Best Practice:** Memoize components that:
- Receive stable props
- Render frequently
- Have expensive render logic
- Are used in lists

#### useCallback for Event Handlers

```typescript
const handleCapture = useCallback(() => {
  // Handler implementation
}, [dependencies]);
```

**Benefit:** Prevents function recreation on every render

---

## Caching Strategy

### Multi-Level Caching Architecture

```
┌──────────────┐
│   Browser    │  Cache-Control: max-age=300 (5 min)
└──────┬───────┘
       │
┌──────▼───────┐
│  CDN/Edge    │  s-maxage=300, stale-while-revalidate=600
└──────┬───────┘
       │
┌──────▼───────┐
│ Server LRU   │  CloudFront: 24h, S3 signed: 50min
└──────┬───────┘
       │
┌──────▼───────┐
│  CloudFront  │  Long-term caching (see CLOUDFRONT.md)
└──────┬───────┘
       │
┌──────▼───────┐
│      S3      │  Origin storage
└──────────────┘
```

### Cache Invalidation Strategy

1. **Image Updates:**
   - New snapshots have unique S3 keys (timestamped)
   - No cache invalidation needed
   - Old images remain cached until TTL expires

2. **Dashboard Updates:**
   - Cache expires after 5 minutes
   - `stale-while-revalidate` serves cached version during update
   - Manual refresh available via UI

3. **URL Signing Cache:**
   - Automatically expires based on TTL
   - CloudFront URLs cached for 24 hours (safe, they don't change)
   - S3 signed URLs cached for 50 minutes (expires before signature)

---

## Database Optimizations

### Indexes

Current indexes in `prisma/schema.prisma`:

```prisma
model Snapshot {
  @@index([webcamId])
  @@index([capturedAt])
}

model Dashboard {
  @@index([slug])
  @@index([userId])
}

model DashboardWebcam {
  @@index([dashboardId])
}
```

### Query Optimization Best Practices

1. **Always use `include` to prevent N+1 queries:**
   ```typescript
   const dashboards = await prisma.dashboard.findMany({
     include: { webcams: { include: { webcam: true } } }
   });
   ```

2. **Use `select` to limit returned fields:**
   ```typescript
   user: { select: { id: true, name: true, email: true } }
   ```

3. **Pagination for large datasets:**
   ```typescript
   const dashboards = await prisma.dashboard.findMany({
     take: limit,
     skip: offset,
     orderBy: { createdAt: 'desc' }
   });
   ```

4. **Use `Promise.all()` for parallel queries:**
   ```typescript
   const [dashboards, total] = await Promise.all([
     prisma.dashboard.findMany({ ... }),
     prisma.dashboard.count({ where })
   ]);
   ```

---

## Monitoring and Metrics

### Key Performance Indicators (KPIs)

1. **URL Signing Performance:**
   - Cache hit rate: Target >90%
   - Signing time: <10ms (cached), <100ms (uncached)

2. **API Response Times:**
   - GET /api/dashboards: <200ms (cached), <500ms (uncached)
   - GET /api/webcams: <100ms (cached), <300ms (uncached)

3. **Database Query Performance:**
   - Dashboard fetch: <100ms
   - Webcam list: <50ms

4. **Image Loading:**
   - CloudFront cache hit rate: >95%
   - Time to first image: <500ms

### Performance Testing

```bash
# Run type checks and linting
npm run type-check
npm run lint

# Run unit tests
npm test

# Build optimization check
npm run build
```

### Production Monitoring

Monitor these metrics in production:

1. **CloudFront Metrics:**
   - Cache hit rate
   - Origin latency
   - Error rate

2. **Database Metrics:**
   - Connection pool utilization
   - Query execution time
   - Slow query log

3. **Application Metrics:**
   - API endpoint response times
   - Error rates
   - Memory usage

---

## Best Practices Summary

### Backend
✅ Use Prisma singleton pattern
✅ Implement LRU cache for expensive operations
✅ Add HTTP cache headers to public endpoints
✅ Optimize database queries (avoid N+1, use indexes)
✅ Use `Promise.all()` for parallel operations

### Frontend
✅ Enable Next.js Image optimization
✅ Use `router.refresh()` instead of `window.location.reload()`
✅ Memoize components and callbacks
✅ Implement proper loading states
✅ Lazy load off-screen content

### Caching
✅ CloudFront for static assets
✅ LRU cache for signed URLs
✅ CDN/edge caching with proper headers
✅ Browser caching with appropriate TTLs

---

## Related Documentation

- [CloudFront Setup](./CLOUDFRONT.md) - CDN configuration and optimization
- [Deployment Guide](./DEPLOYMENT.md) - Production deployment best practices
- [Authentication](./AUTHENTICATION.md) - Security and auth setup

---

**Last Updated:** 2025-12-29
**Optimization Version:** v2.0
