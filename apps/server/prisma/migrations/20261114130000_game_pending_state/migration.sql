-- AlterTable
ALTER TABLE "games"
    ADD COLUMN "draw_offer_by" TEXT,
    ADD COLUMN "draw_offer_player_moves" INTEGER,
    ADD COLUMN "last_draw_offer_by" TEXT,
    ADD COLUMN "last_draw_offer_player_moves" INTEGER,
    ADD COLUMN "takeback_by" TEXT,
    ADD COLUMN "takeback_plies" INTEGER,
    ADD COLUMN "processed_message_ids" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
