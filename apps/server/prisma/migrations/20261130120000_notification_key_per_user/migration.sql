-- Ключ идемпотентности уникален в рамках пользователя
DROP INDEX "notifications_key_key";

CREATE UNIQUE INDEX "notifications_user_id_key_key" ON "notifications"("user_id", "key");
