-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "postgis";

-- AlterTable
ALTER TABLE "webcams" ADD COLUMN "location" geometry(Point, 4326);

-- CreateIndex
CREATE INDEX "idx_webcams_location" ON "webcams" USING GIST ("location");

-- Backfill Data
-- Calculate location from existing latitude and longitude
UPDATE "webcams" 
SET "location" = ST_SetSRID(ST_MakePoint("longitude", "latitude"), 4326) 
WHERE "latitude" IS NOT NULL AND "longitude" IS NOT NULL;
