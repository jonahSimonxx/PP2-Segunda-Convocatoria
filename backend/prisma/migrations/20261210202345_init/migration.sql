-- CreateTable
CREATE TABLE "form_schema_versions" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "source" TEXT NOT NULL DEFAULT 'mock',
    "synced_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "raw_payload" TEXT NOT NULL,
    "notes" TEXT
);

-- CreateTable
CREATE TABLE "form_fields" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "schema_version_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "label" TEXT,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "validation" TEXT NOT NULL DEFAULT '{}',
    "extra" TEXT NOT NULL DEFAULT '{}',
    CONSTRAINT "form_fields_schema_version_id_fkey" FOREIGN KEY ("schema_version_id") REFERENCES "form_schema_versions" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "patient_records" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "schema_version_id" INTEGER,
    "data" TEXT NOT NULL DEFAULT '{}',
    "sync_status" TEXT NOT NULL DEFAULT 'pending',
    "sync_error" TEXT,
    "synced_at" DATETIME,
    "captured_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "patient_records_schema_version_id_fkey" FOREIGN KEY ("schema_version_id") REFERENCES "form_schema_versions" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "sync_runs" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "direction" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "started_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" DATETIME,
    "details" TEXT NOT NULL DEFAULT '{}'
);

-- CreateIndex
CREATE INDEX "form_fields_schema_version_id_sort_order_id_idx" ON "form_fields"("schema_version_id", "sort_order", "id");

-- CreateIndex
CREATE UNIQUE INDEX "form_fields_schema_version_id_name_key" ON "form_fields"("schema_version_id", "name");

-- CreateIndex
CREATE INDEX "patient_records_sync_status_created_at_idx" ON "patient_records"("sync_status", "created_at");

-- CreateIndex
CREATE INDEX "patient_records_schema_version_id_idx" ON "patient_records"("schema_version_id");

-- CreateIndex
CREATE INDEX "sync_runs_started_at_idx" ON "sync_runs"("started_at");
