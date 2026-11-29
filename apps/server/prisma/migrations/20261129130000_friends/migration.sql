-- Друзья: заявки, дружба и блокировки
CREATE TABLE "friend_requests" (
  "id" TEXT NOT NULL,
  "requester_id" TEXT NOT NULL,
  "addressee_id" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "responded_at" TIMESTAMP(3),

  CONSTRAINT "friend_requests_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "friend_requests_requester_id_addressee_id_key" ON "friend_requests"("requester_id", "addressee_id");
CREATE INDEX "friend_requests_addressee_id_idx" ON "friend_requests"("addressee_id");

CREATE TABLE "friendships" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "friend_id" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "friendships_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "friendships_user_id_friend_id_key" ON "friendships"("user_id", "friend_id");
CREATE INDEX "friendships_friend_id_idx" ON "friendships"("friend_id");

CREATE TABLE "blocks" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "blocked_id" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "blocks_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "blocks_user_id_blocked_id_key" ON "blocks"("user_id", "blocked_id");
