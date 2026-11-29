-- AlterTable
ALTER TABLE "games"
    ADD COLUMN "reason" TEXT,
    ADD COLUMN "rated" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "time_control_minutes" INTEGER,
    ADD COLUMN "time_control_increment_seconds" INTEGER,
    ADD COLUMN "last_move_at" TIMESTAMP(3);
