-- Performance indexes for scaling to 50,000+ webcams
-- Migration: add_performance_indexes
--
-- IMPORTANT: Run this migration during low-traffic periods.
-- CONCURRENTLY prevents table locks but may take longer on large tables.
-- For 50,000+ webcams with millions of snapshots, expect 5-15 minutes.

-- =============================================
-- WEBCAMS TABLE INDEXES
-- =============================================

-- Index for filtering active webcams ordered by creation date
-- Used by: GET /api/webcams (most common query), cron jobs
CREATE INDEX CONCURRENTLY IF NOT EXISTS "idx_webcams_active_created"
ON "webcams" ("active", "created_at" DESC);

-- Index for external ID lookups (bulk imports, external integrations)
-- Used by: POST /api/webcams (upsert by externalId), search
CREATE INDEX CONCURRENTLY IF NOT EXISTS "idx_webcams_external_id"
ON "webcams" ("external_id")
WHERE "external_id" IS NOT NULL;

-- Index for owner filtering
-- Used by: Admin filtering by owner/source
CREATE INDEX CONCURRENTLY IF NOT EXISTS "idx_webcams_owner"
ON "webcams" ("owner")
WHERE "owner" IS NOT NULL;

-- Index for geographic queries (bounding box searches)
-- Used by: Map-based webcam discovery
CREATE INDEX CONCURRENTLY IF NOT EXISTS "idx_webcams_geo"
ON "webcams" ("latitude", "longitude")
WHERE "latitude" IS NOT NULL AND "longitude" IS NOT NULL;

-- =============================================
-- SNAPSHOTS TABLE INDEXES
-- =============================================

-- Compound index for fetching snapshots by webcam ordered by date (CRITICAL)
-- This is the most important index - used by virtually every snapshot query
-- Replaces the need for separate webcamId and capturedAt indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS "idx_snapshots_webcam_captured"
ON "snapshots" ("webcam_id", "captured_at" DESC);

-- Index for deduplication checks (finding duplicate images by hash)
-- Used by: CaptureSnapshotUseCase when checking for duplicates
CREATE INDEX CONCURRENTLY IF NOT EXISTS "idx_snapshots_image_hash"
ON "snapshots" ("image_hash")
WHERE "image_hash" IS NOT NULL;

-- Index for time-range queries across all webcams
-- Used by: Cleanup jobs, analytics, time-based filtering
CREATE INDEX CONCURRENTLY IF NOT EXISTS "idx_snapshots_captured_desc"
ON "snapshots" ("captured_at" DESC);

-- =============================================
-- CLEANUP: DROP REDUNDANT INDEXES
-- Run these AFTER verifying the new indexes work correctly
-- =============================================

-- The compound index idx_snapshots_webcam_captured replaces these:
DROP INDEX IF EXISTS "snapshots_webcam_id_idx";
DROP INDEX IF EXISTS "snapshots_captured_at_idx";

-- =============================================
-- VERIFICATION QUERIES
-- Run these after migration to verify indexes are being used:
-- =============================================
--
-- Check active webcams query plan:
-- EXPLAIN ANALYZE SELECT * FROM webcams WHERE active = true ORDER BY created_at DESC LIMIT 50;
--
-- Check snapshots by webcam query plan:
-- EXPLAIN ANALYZE SELECT * FROM snapshots WHERE webcam_id = 'xxx' ORDER BY captured_at DESC LIMIT 100;
--
-- Check hash deduplication query plan:
-- EXPLAIN ANALYZE SELECT * FROM snapshots WHERE image_hash = 'xxx' LIMIT 1;
--
-- List all indexes:
-- SELECT indexname, indexdef FROM pg_indexes WHERE tablename IN ('webcams', 'snapshots');
