-- AlterTable
ALTER TABLE "rooms"
    ADD COLUMN "code" TEXT,
    ADD COLUMN "creator_id" TEXT,
    ADD COLUMN "creator_color" TEXT NOT NULL DEFAULT 'w',
    ADD COLUMN "white_player_id" TEXT,
    ADD COLUMN "black_player_id" TEXT,
    ADD COLUMN "observers" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN "time_control_minutes" INTEGER,
    ADD COLUMN "time_control_increment_seconds" INTEGER,
    ADD COLUMN "rated" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "allow_observers" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "expires_at" TIMESTAMP(3) NOT NULL DEFAULT (NOW() + INTERVAL '30 minutes'),
    ADD COLUMN "rematch_requested_by" TEXT,
    DROP COLUMN "name";

UPDATE "rooms"
SET "creator_id" = "host_id",
    "white_player_id" = "host_id",
    "black_player_id" = "guest_id",
    "code" = TRANSLATE(UPPER(SUBSTRING(MD5("id" || RANDOM()::text) FROM 1 FOR 8)), '01', '23');

ALTER TABLE "rooms"
    DROP COLUMN "host_id",
    DROP COLUMN "guest_id",
    ALTER COLUMN "code" SET NOT NULL,
    ADD CONSTRAINT "rooms_code_key" UNIQUE ("code");
