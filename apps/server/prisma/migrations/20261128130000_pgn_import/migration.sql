-- PGN import metadata
ALTER TABLE "games"
  ADD COLUMN "is_imported" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "imported_by_id" TEXT,
  ADD COLUMN "import_batch_id" TEXT,
  ADD COLUMN "white_name" TEXT,
  ADD COLUMN "black_name" TEXT,
  ADD COLUMN "initial_fen" TEXT;

CREATE INDEX "games_imported_by_id_idx" ON "games"("imported_by_id");
CREATE INDEX "games_import_batch_id_idx" ON "games"("import_batch_id");
