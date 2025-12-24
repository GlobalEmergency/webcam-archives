-- CreateTable
CREATE TABLE "webcams" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "refresh_rate" INTEGER NOT NULL DEFAULT 900,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webcams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "snapshots" (
    "id" TEXT NOT NULL,
    "webcam_id" TEXT NOT NULL,
    "s3_key" TEXT NOT NULL,
    "s3_url" TEXT NOT NULL,
    "detected_datetime" TEXT,
    "captured_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "file_size" INTEGER,
    "width" INTEGER,
    "height" INTEGER,

    CONSTRAINT "snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "webcams_url_key" ON "webcams"("url");

-- CreateIndex
CREATE INDEX "snapshots_webcam_id_idx" ON "snapshots"("webcam_id");

-- CreateIndex
CREATE INDEX "snapshots_captured_at_idx" ON "snapshots"("captured_at");

-- AddForeignKey
ALTER TABLE "snapshots" ADD CONSTRAINT "snapshots_webcam_id_fkey" FOREIGN KEY ("webcam_id") REFERENCES "webcams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
