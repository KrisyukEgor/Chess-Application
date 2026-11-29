-- Приглашения друзей в игру
CREATE TABLE "friend_invitations" (
  "id" TEXT NOT NULL,
  "inviter_id" TEXT NOT NULL,
  "invitee_id" TEXT NOT NULL,
  "color" TEXT NOT NULL,
  "time_control_minutes" INTEGER,
  "time_control_increment_seconds" INTEGER,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expires_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "friend_invitations_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "friend_invitations_inviter_id_invitee_id_key" ON "friend_invitations"("inviter_id", "invitee_id");
CREATE INDEX "friend_invitations_invitee_id_idx" ON "friend_invitations"("invitee_id");
CREATE INDEX "friend_invitations_status_idx" ON "friend_invitations"("status");
