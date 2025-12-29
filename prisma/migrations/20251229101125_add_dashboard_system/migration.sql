-- CreateTable
CREATE TABLE "dashboards" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "user_id" TEXT NOT NULL,
    "is_public" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dashboards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dashboard_webcams" (
    "id" TEXT NOT NULL,
    "dashboard_id" TEXT NOT NULL,
    "webcam_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "grid_x" INTEGER NOT NULL DEFAULT 0,
    "grid_y" INTEGER NOT NULL DEFAULT 0,
    "grid_w" INTEGER NOT NULL DEFAULT 1,
    "grid_h" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "dashboard_webcams_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "dashboards_slug_key" ON "dashboards"("slug");

-- CreateIndex
CREATE INDEX "dashboards_slug_idx" ON "dashboards"("slug");

-- CreateIndex
CREATE INDEX "dashboards_user_id_idx" ON "dashboards"("user_id");

-- CreateIndex
CREATE INDEX "dashboard_webcams_dashboard_id_idx" ON "dashboard_webcams"("dashboard_id");

-- CreateIndex
CREATE UNIQUE INDEX "dashboard_webcams_dashboard_id_webcam_id_key" ON "dashboard_webcams"("dashboard_id", "webcam_id");

-- AddForeignKey
ALTER TABLE "dashboards" ADD CONSTRAINT "dashboards_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dashboard_webcams" ADD CONSTRAINT "dashboard_webcams_dashboard_id_fkey" FOREIGN KEY ("dashboard_id") REFERENCES "dashboards"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dashboard_webcams" ADD CONSTRAINT "dashboard_webcams_webcam_id_fkey" FOREIGN KEY ("webcam_id") REFERENCES "webcams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
