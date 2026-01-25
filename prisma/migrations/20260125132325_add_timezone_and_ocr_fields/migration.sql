-- AlterTable
ALTER TABLE "webcams" ADD COLUMN     "ocr_enabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "timezone" TEXT NOT NULL DEFAULT 'UTC';
