-- Лимит импортов считается по времени вставки, а не по дате из PGN
ALTER TABLE "games" ADD COLUMN "imported_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;

UPDATE "games" SET "imported_at" = CURRENT_TIMESTAMP WHERE "is_imported" = true;
