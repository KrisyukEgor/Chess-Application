-- Доработка текущей схемы инвариантами из спеки без изменения модели данных приложения.
-- CHECK и FK добавляются NOT VALID: деплой не падает на существующих «грязных» строках,
-- но каждая новая или обновлённая строка проверяется сразу.
-- Проверить невалидные строки можно скриптом prisma/verify-integrity.sql.

-- countries (листинг 1)
ALTER TABLE "countries" DROP CONSTRAINT IF EXISTS "countries_code_format_check";
ALTER TABLE "countries" ADD CONSTRAINT "countries_code_format_check"
  CHECK ("code" ~ '^[A-Z]{2}$') NOT VALID;

DROP INDEX IF EXISTS "countries_name_en_key";
CREATE UNIQUE INDEX "countries_name_en_key" ON "countries" ("name_en");

-- users (листинг 2)
ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_role_check";
ALTER TABLE "users" ADD CONSTRAINT "users_role_check"
  CHECK ("role" IN ('player', 'admin')) NOT VALID;

ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_username_format_check";
ALTER TABLE "users" ADD CONSTRAINT "users_username_format_check"
  CHECK ("username" ~ '^[A-Za-z0-9_-]{3,20}$') NOT VALID;

ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_country_code_format_check";
ALTER TABLE "users" ADD CONSTRAINT "users_country_code_format_check"
  CHECK ("country_code" ~ '^[A-Z]{2}$') NOT VALID;

-- sessions (листинг 3); FK внутри модуля auth — межмодульных FK проект не держит.
ALTER TABLE "sessions" DROP CONSTRAINT IF EXISTS "sessions_expires_check";
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_expires_check"
  CHECK ("expires_at" > "created_at") NOT VALID;

ALTER TABLE "sessions" DROP CONSTRAINT IF EXISTS "sessions_user_id_fkey";
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE NOT VALID;

DROP INDEX IF EXISTS "sessions_refresh_token_hash_key";
CREATE UNIQUE INDEX "sessions_refresh_token_hash_key" ON "sessions" ("refresh_token_hash");

-- email_tokens (листинг 5); kind в приложении — 'verify' | 'reset'.
ALTER TABLE "email_tokens" DROP CONSTRAINT IF EXISTS "email_tokens_kind_check";
ALTER TABLE "email_tokens" ADD CONSTRAINT "email_tokens_kind_check"
  CHECK ("kind" IN ('verify', 'reset')) NOT VALID;

ALTER TABLE "email_tokens" DROP CONSTRAINT IF EXISTS "email_tokens_expires_check";
ALTER TABLE "email_tokens" ADD CONSTRAINT "email_tokens_expires_check"
  CHECK ("expires_at" > "created_at") NOT VALID;

ALTER TABLE "email_tokens" DROP CONSTRAINT IF EXISTS "email_tokens_user_id_fkey";
ALTER TABLE "email_tokens" ADD CONSTRAINT "email_tokens_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE NOT VALID;

-- rooms (листинг 11); статусы и цвета — текущие значения домена.
ALTER TABLE "rooms" DROP CONSTRAINT IF EXISTS "rooms_code_format_check";
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_code_format_check"
  CHECK ("code" ~ '^[A-HJ-NP-Z2-9]{8}$') NOT VALID;

ALTER TABLE "rooms" DROP CONSTRAINT IF EXISTS "rooms_status_check";
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_status_check"
  CHECK ("status" IN ('waiting', 'in_game', 'closed')) NOT VALID;

ALTER TABLE "rooms" DROP CONSTRAINT IF EXISTS "rooms_creator_color_check";
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_creator_color_check"
  CHECK ("creator_color" IN ('w', 'b')) NOT VALID;

ALTER TABLE "rooms" DROP CONSTRAINT IF EXISTS "rooms_expires_check";
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_expires_check"
  CHECK ("expires_at" > "created_at") NOT VALID;

ALTER TABLE "rooms" DROP CONSTRAINT IF EXISTS "rooms_time_control_check";
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_time_control_check"
  CHECK (
    ("time_control_minutes" IS NULL AND "time_control_increment_seconds" IS NULL) OR
    ("time_control_minutes" BETWEEN 1 AND 180 AND "time_control_increment_seconds" BETWEEN 0 AND 60)
  ) NOT VALID;

DROP INDEX IF EXISTS "idx_rooms_waiting_creator";
CREATE UNIQUE INDEX "idx_rooms_waiting_creator" ON "rooms" ("creator_id")
  WHERE "status" = 'waiting' AND "creator_id" IS NOT NULL;

-- games (листинг 15); причины завершения — Reason из @chess/shared.
ALTER TABLE "games" DROP CONSTRAINT IF EXISTS "games_status_check";
ALTER TABLE "games" ADD CONSTRAINT "games_status_check"
  CHECK ("status" IN ('waiting', 'in_progress', 'finished')) NOT VALID;

ALTER TABLE "games" DROP CONSTRAINT IF EXISTS "games_turn_check";
ALTER TABLE "games" ADD CONSTRAINT "games_turn_check"
  CHECK ("turn" IN ('w', 'b')) NOT VALID;

ALTER TABLE "games" DROP CONSTRAINT IF EXISTS "games_winner_check";
ALTER TABLE "games" ADD CONSTRAINT "games_winner_check"
  CHECK ("winner" IS NULL OR "winner" IN ('w', 'b', 'draw')) NOT VALID;

ALTER TABLE "games" DROP CONSTRAINT IF EXISTS "games_reason_check";
ALTER TABLE "games" ADD CONSTRAINT "games_reason_check"
  CHECK ("reason" IS NULL OR "reason" IN (
    'checkmate', 'resignation', 'timeout', 'draw_agreement', 'aborted', 'administrative',
    'stalemate', 'repetition', 'fifty_moves', 'insufficient_material'
  )) NOT VALID;

ALTER TABLE "games" DROP CONSTRAINT IF EXISTS "games_time_control_check";
ALTER TABLE "games" ADD CONSTRAINT "games_time_control_check"
  CHECK (
    ("time_control_minutes" IS NULL AND "time_control_increment_seconds" IS NULL) OR
    ("time_control_minutes" BETWEEN 1 AND 180 AND "time_control_increment_seconds" BETWEEN 0 AND 60)
  ) NOT VALID;

ALTER TABLE "games" DROP CONSTRAINT IF EXISTS "games_finish_time_check";
ALTER TABLE "games" ADD CONSTRAINT "games_finish_time_check"
  CHECK ("finished_at" IS NULL OR "started_at" IS NULL OR "finished_at" >= "started_at") NOT VALID;

-- friend_requests (листинг 8)
ALTER TABLE "friend_requests" DROP CONSTRAINT IF EXISTS "friend_requests_pair_check";
ALTER TABLE "friend_requests" ADD CONSTRAINT "friend_requests_pair_check"
  CHECK ("requester_id" <> "addressee_id") NOT VALID;

ALTER TABLE "friend_requests" DROP CONSTRAINT IF EXISTS "friend_requests_status_check";
ALTER TABLE "friend_requests" ADD CONSTRAINT "friend_requests_status_check"
  CHECK ("status" IN ('pending', 'accepted', 'declined', 'cancelled')) NOT VALID;

DROP INDEX IF EXISTS "idx_friend_requests_pair";
CREATE UNIQUE INDEX "idx_friend_requests_pair" ON "friend_requests"
  (LEAST("requester_id", "addressee_id"), GREATEST("requester_id", "addressee_id"));

-- friendships (листинг 8)
ALTER TABLE "friendships" DROP CONSTRAINT IF EXISTS "friendships_pair_check";
ALTER TABLE "friendships" ADD CONSTRAINT "friendships_pair_check"
  CHECK ("user_id" <> "friend_id") NOT VALID;

DROP INDEX IF EXISTS "idx_friendships_pair";
CREATE UNIQUE INDEX "idx_friendships_pair" ON "friendships"
  (LEAST("user_id", "friend_id"), GREATEST("user_id", "friend_id"));

-- blocks (листинг 9)
ALTER TABLE "blocks" DROP CONSTRAINT IF EXISTS "blocks_pair_check";
ALTER TABLE "blocks" ADD CONSTRAINT "blocks_pair_check"
  CHECK ("user_id" <> "blocked_id") NOT VALID;

-- friend_invitations (аналог листинга 12)
ALTER TABLE "friend_invitations" DROP CONSTRAINT IF EXISTS "friend_invitations_pair_check";
ALTER TABLE "friend_invitations" ADD CONSTRAINT "friend_invitations_pair_check"
  CHECK ("inviter_id" <> "invitee_id") NOT VALID;

ALTER TABLE "friend_invitations" DROP CONSTRAINT IF EXISTS "friend_invitations_color_check";
ALTER TABLE "friend_invitations" ADD CONSTRAINT "friend_invitations_color_check"
  CHECK ("color" IN ('w', 'b')) NOT VALID;

ALTER TABLE "friend_invitations" DROP CONSTRAINT IF EXISTS "friend_invitations_status_check";
ALTER TABLE "friend_invitations" ADD CONSTRAINT "friend_invitations_status_check"
  CHECK ("status" IN ('pending', 'accepted', 'declined', 'cancelled')) NOT VALID;

ALTER TABLE "friend_invitations" DROP CONSTRAINT IF EXISTS "friend_invitations_expires_check";
ALTER TABLE "friend_invitations" ADD CONSTRAINT "friend_invitations_expires_check"
  CHECK ("expires_at" > "created_at") NOT VALID;

ALTER TABLE "friend_invitations" DROP CONSTRAINT IF EXISTS "friend_invitations_time_control_check";
ALTER TABLE "friend_invitations" ADD CONSTRAINT "friend_invitations_time_control_check"
  CHECK (
    ("time_control_minutes" IS NULL AND "time_control_increment_seconds" IS NULL) OR
    ("time_control_minutes" BETWEEN 1 AND 180 AND "time_control_increment_seconds" BETWEEN 0 AND 60)
  ) NOT VALID;

-- notifications и notification_settings (листинги 23-24)
ALTER TABLE "notifications" DROP CONSTRAINT IF EXISTS "notifications_type_check";
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_type_check"
  CHECK ("type" IN ('friend_request', 'friend_accept', 'game_start', 'draw', 'takeback', 'rematch', 'admin')) NOT VALID;

ALTER TABLE "notification_settings" DROP CONSTRAINT IF EXISTS "notification_settings_type_check";
ALTER TABLE "notification_settings" ADD CONSTRAINT "notification_settings_type_check"
  CHECK ("type" IN ('friend_request', 'friend_accept', 'game_start', 'draw', 'takeback', 'rematch', 'admin')) NOT VALID;

-- system_settings (листинг 25); диапазоны — из admin.service.ts.
ALTER TABLE "system_settings" DROP CONSTRAINT IF EXISTS "system_settings_key_check";
ALTER TABLE "system_settings" ADD CONSTRAINT "system_settings_key_check"
  CHECK ("key" IN ('maxObservers', 'roomTtlMinutes', 'notificationRetentionDays', 'mailDailyLimit')) NOT VALID;

ALTER TABLE "system_settings" DROP CONSTRAINT IF EXISTS "system_settings_value_range_check";
ALTER TABLE "system_settings" ADD CONSTRAINT "system_settings_value_range_check"
  CHECK (
    ("key" = 'maxObservers' AND "value" BETWEEN 0 AND 50) OR
    ("key" = 'roomTtlMinutes' AND "value" BETWEEN 5 AND 240) OR
    ("key" = 'notificationRetentionDays' AND "value" BETWEEN 30 AND 365) OR
    ("key" = 'mailDailyLimit' AND "value" BETWEEN 10 AND 1000)
  ) NOT VALID;

-- audit_logs (листинг 26); действия — из admin.service.ts и скриптов admin:create/admin:disable.
-- Триггер неизменяемости audit_logs уже создан миграцией 20261129140000.
ALTER TABLE "audit_logs" DROP CONSTRAINT IF EXISTS "audit_logs_action_check";
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_action_check"
  CHECK ("action" IN ('block', 'unblock', 'logout', 'admin:create', 'admin:disable')) NOT VALID;

-- Функции (листинги 27-29, 42) в адаптации под текущие колонки.
CREATE OR REPLACE FUNCTION time_category(p_minutes int, p_increment int) RETURNS varchar
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN p_minutes * 60 + 40 * p_increment < 180 THEN 'bullet'
    WHEN p_minutes * 60 + 40 * p_increment < 600 THEN 'blitz'
    ELSE 'rapid'
  END::varchar
$$;

CREATE OR REPLACE FUNCTION is_blocked_pair(p_a text, p_b text) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM "blocks"
    WHERE ("user_id" = p_a AND "blocked_id" = p_b)
       OR ("user_id" = p_b AND "blocked_id" = p_a)
  )
$$;

CREATE OR REPLACE FUNCTION player_stats(p_user text)
RETURNS TABLE(category varchar, color varchar, total bigint, wins bigint, losses bigint, draws bigint)
LANGUAGE sql STABLE AS $$
  SELECT time_category(g."time_control_minutes", g."time_control_increment_seconds"),
         gp.color,
         count(*),
         count(*) FILTER (WHERE g."winner" = gp.color),
         count(*) FILTER (WHERE g."winner" IN ('w', 'b') AND g."winner" <> gp.color),
         count(*) FILTER (WHERE g."winner" = 'draw')
  FROM "games" g
  CROSS JOIN LATERAL (VALUES ('w'::varchar, g."white_player_id"), ('b'::varchar, g."black_player_id"))
    AS gp(color, user_id)
  WHERE gp.user_id = p_user
    AND g."status" = 'finished'
    AND g."time_control_minutes" IS NOT NULL
  GROUP BY 1, 2
$$;

CREATE OR REPLACE FUNCTION purge_expired() RETURNS void
LANGUAGE plpgsql AS $$
DECLARE v_days int;
BEGIN
  SELECT "value" INTO v_days FROM "system_settings" WHERE "key" = 'notificationRetentionDays';

  DELETE FROM "rooms" WHERE "status" = 'waiting' AND "expires_at" < NOW();
  DELETE FROM "email_tokens" WHERE "expires_at" < NOW() - INTERVAL '7 days';
  DELETE FROM "email_outbox" WHERE "sent_at" IS NOT NULL AND "sent_at" < NOW() - INTERVAL '7 days';
  DELETE FROM "notifications" WHERE "created_at" < NOW() - make_interval(days => coalesce(v_days, 30));
END
$$;

-- Лимит наблюдателей (аналог листинга 36) — значение берётся из system_settings.
CREATE OR REPLACE FUNCTION trg_rooms_observers_limit() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE v_max int;
BEGIN
  IF NEW.observers IS NULL OR cardinality(NEW.observers) = 0 THEN
    RETURN NEW;
  END IF;
  SELECT "value" INTO v_max FROM "system_settings" WHERE "key" = 'maxObservers';
  IF cardinality(NEW.observers) > coalesce(v_max, 20) THEN
    RAISE EXCEPTION 'Превышен лимит наблюдателей в комнате';
  END IF;
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS rooms_observers_limit ON "rooms";
CREATE TRIGGER rooms_observers_limit BEFORE INSERT OR UPDATE OF "observers" ON "rooms"
  FOR EACH ROW EXECUTE FUNCTION trg_rooms_observers_limit();
