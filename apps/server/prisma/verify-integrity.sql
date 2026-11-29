-- Проверка объектов, созданных миграцией 20261130150000_spec_integrity.
-- Запуск: psql "$DATABASE_URL" -f apps/server/prisma/verify-integrity.sql
-- Успех: NOTICE "Проверка пройдена". Любой отсутствующий объект — исключение.

DO $verify$
DECLARE
  v_missing text[] := ARRAY[]::text[];
BEGIN
  IF to_regclass('public.countries') IS NULL THEN v_missing := array_append(v_missing, 'table countries'); END IF;
  IF to_regclass('public.users') IS NULL THEN v_missing := array_append(v_missing, 'table users'); END IF;
  IF to_regclass('public.sessions') IS NULL THEN v_missing := array_append(v_missing, 'table sessions'); END IF;
  IF to_regclass('public.email_tokens') IS NULL THEN v_missing := array_append(v_missing, 'table email_tokens'); END IF;
  IF to_regclass('public.rooms') IS NULL THEN v_missing := array_append(v_missing, 'table rooms'); END IF;
  IF to_regclass('public.games') IS NULL THEN v_missing := array_append(v_missing, 'table games'); END IF;
  IF to_regclass('public.friend_requests') IS NULL THEN v_missing := array_append(v_missing, 'table friend_requests'); END IF;
  IF to_regclass('public.friendships') IS NULL THEN v_missing := array_append(v_missing, 'table friendships'); END IF;
  IF to_regclass('public.blocks') IS NULL THEN v_missing := array_append(v_missing, 'table blocks'); END IF;
  IF to_regclass('public.friend_invitations') IS NULL THEN v_missing := array_append(v_missing, 'table friend_invitations'); END IF;
  IF to_regclass('public.notifications') IS NULL THEN v_missing := array_append(v_missing, 'table notifications'); END IF;
  IF to_regclass('public.notification_settings') IS NULL THEN v_missing := array_append(v_missing, 'table notification_settings'); END IF;
  IF to_regclass('public.system_settings') IS NULL THEN v_missing := array_append(v_missing, 'table system_settings'); END IF;
  IF to_regclass('public.audit_logs') IS NULL THEN v_missing := array_append(v_missing, 'table audit_logs'); END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_role_check' AND conrelid = 'public.users'::regclass) THEN v_missing := array_append(v_missing, 'CHECK users_role_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_username_format_check' AND conrelid = 'public.users'::regclass) THEN v_missing := array_append(v_missing, 'CHECK users_username_format_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_country_code_format_check' AND conrelid = 'public.users'::regclass) THEN v_missing := array_append(v_missing, 'CHECK users_country_code_format_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'countries_code_format_check' AND conrelid = 'public.countries'::regclass) THEN v_missing := array_append(v_missing, 'CHECK countries_code_format_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sessions_expires_check' AND conrelid = 'public.sessions'::regclass) THEN v_missing := array_append(v_missing, 'CHECK sessions_expires_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'email_tokens_kind_check' AND conrelid = 'public.email_tokens'::regclass) THEN v_missing := array_append(v_missing, 'CHECK email_tokens_kind_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'email_tokens_expires_check' AND conrelid = 'public.email_tokens'::regclass) THEN v_missing := array_append(v_missing, 'CHECK email_tokens_expires_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rooms_code_format_check' AND conrelid = 'public.rooms'::regclass) THEN v_missing := array_append(v_missing, 'CHECK rooms_code_format_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rooms_status_check' AND conrelid = 'public.rooms'::regclass) THEN v_missing := array_append(v_missing, 'CHECK rooms_status_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rooms_creator_color_check' AND conrelid = 'public.rooms'::regclass) THEN v_missing := array_append(v_missing, 'CHECK rooms_creator_color_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rooms_expires_check' AND conrelid = 'public.rooms'::regclass) THEN v_missing := array_append(v_missing, 'CHECK rooms_expires_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rooms_time_control_check' AND conrelid = 'public.rooms'::regclass) THEN v_missing := array_append(v_missing, 'CHECK rooms_time_control_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'games_status_check' AND conrelid = 'public.games'::regclass) THEN v_missing := array_append(v_missing, 'CHECK games_status_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'games_turn_check' AND conrelid = 'public.games'::regclass) THEN v_missing := array_append(v_missing, 'CHECK games_turn_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'games_winner_check' AND conrelid = 'public.games'::regclass) THEN v_missing := array_append(v_missing, 'CHECK games_winner_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'games_reason_check' AND conrelid = 'public.games'::regclass) THEN v_missing := array_append(v_missing, 'CHECK games_reason_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'games_time_control_check' AND conrelid = 'public.games'::regclass) THEN v_missing := array_append(v_missing, 'CHECK games_time_control_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'games_finish_time_check' AND conrelid = 'public.games'::regclass) THEN v_missing := array_append(v_missing, 'CHECK games_finish_time_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'friend_requests_pair_check' AND conrelid = 'public.friend_requests'::regclass) THEN v_missing := array_append(v_missing, 'CHECK friend_requests_pair_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'friend_requests_status_check' AND conrelid = 'public.friend_requests'::regclass) THEN v_missing := array_append(v_missing, 'CHECK friend_requests_status_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'friendships_pair_check' AND conrelid = 'public.friendships'::regclass) THEN v_missing := array_append(v_missing, 'CHECK friendships_pair_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'blocks_pair_check' AND conrelid = 'public.blocks'::regclass) THEN v_missing := array_append(v_missing, 'CHECK blocks_pair_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'friend_invitations_pair_check' AND conrelid = 'public.friend_invitations'::regclass) THEN v_missing := array_append(v_missing, 'CHECK friend_invitations_pair_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'friend_invitations_color_check' AND conrelid = 'public.friend_invitations'::regclass) THEN v_missing := array_append(v_missing, 'CHECK friend_invitations_color_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'friend_invitations_status_check' AND conrelid = 'public.friend_invitations'::regclass) THEN v_missing := array_append(v_missing, 'CHECK friend_invitations_status_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'friend_invitations_expires_check' AND conrelid = 'public.friend_invitations'::regclass) THEN v_missing := array_append(v_missing, 'CHECK friend_invitations_expires_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'friend_invitations_time_control_check' AND conrelid = 'public.friend_invitations'::regclass) THEN v_missing := array_append(v_missing, 'CHECK friend_invitations_time_control_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notifications_type_check' AND conrelid = 'public.notifications'::regclass) THEN v_missing := array_append(v_missing, 'CHECK notifications_type_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notification_settings_type_check' AND conrelid = 'public.notification_settings'::regclass) THEN v_missing := array_append(v_missing, 'CHECK notification_settings_type_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'system_settings_key_check' AND conrelid = 'public.system_settings'::regclass) THEN v_missing := array_append(v_missing, 'CHECK system_settings_key_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'system_settings_value_range_check' AND conrelid = 'public.system_settings'::regclass) THEN v_missing := array_append(v_missing, 'CHECK system_settings_value_range_check'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'audit_logs_action_check' AND conrelid = 'public.audit_logs'::regclass) THEN v_missing := array_append(v_missing, 'CHECK audit_logs_action_check'); END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sessions_user_id_fkey' AND conrelid = 'public.sessions'::regclass) THEN v_missing := array_append(v_missing, 'FK sessions_user_id_fkey'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'email_tokens_user_id_fkey' AND conrelid = 'public.email_tokens'::regclass) THEN v_missing := array_append(v_missing, 'FK email_tokens_user_id_fkey'); END IF;

  IF to_regprocedure('public.time_category(integer,integer)') IS NULL THEN v_missing := array_append(v_missing, 'FUNCTION time_category'); END IF;
  IF to_regprocedure('public.is_blocked_pair(text,text)') IS NULL THEN v_missing := array_append(v_missing, 'FUNCTION is_blocked_pair'); END IF;
  IF to_regprocedure('public.player_stats(text)') IS NULL THEN v_missing := array_append(v_missing, 'FUNCTION player_stats'); END IF;
  IF to_regprocedure('public.purge_expired()') IS NULL THEN v_missing := array_append(v_missing, 'FUNCTION purge_expired'); END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'rooms_observers_limit' AND tgrelid = 'public.rooms'::regclass AND NOT tgisinternal) THEN v_missing := array_append(v_missing, 'TRIGGER rooms_observers_limit'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'audit_no_update_delete' AND tgrelid = 'public.audit_logs'::regclass AND NOT tgisinternal) THEN v_missing := array_append(v_missing, 'TRIGGER audit_no_update_delete'); END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_index WHERE indexrelid = 'public.sessions_refresh_token_hash_key'::regclass) THEN v_missing := array_append(v_missing, 'INDEX sessions_refresh_token_hash_key'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_index WHERE indexrelid = 'public.idx_rooms_waiting_creator'::regclass) THEN v_missing := array_append(v_missing, 'INDEX idx_rooms_waiting_creator'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_index WHERE indexrelid = 'public.idx_friend_requests_pair'::regclass) THEN v_missing := array_append(v_missing, 'INDEX idx_friend_requests_pair'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_index WHERE indexrelid = 'public.idx_friendships_pair'::regclass) THEN v_missing := array_append(v_missing, 'INDEX idx_friendships_pair'); END IF;

  IF array_length(v_missing, 1) > 0 THEN
    RAISE EXCEPTION 'Не найдены объекты: %', array_to_string(v_missing, ', ');
  END IF;
  RAISE NOTICE 'Проверка пройдена: все ограничения, функции, триггеры и индексы на месте';
END
$verify$;

-- Строки, не прошедшие NOT VALID-проверки. Пустые столбцы = нарушений нет.
SELECT 'users.role' AS проверка, count(*) AS нарушений FROM "users" WHERE "role" NOT IN ('player', 'admin')
UNION ALL SELECT 'users.username', count(*) FROM "users" WHERE "username" !~ '^[A-Za-z0-9_-]{3,20}$'
UNION ALL SELECT 'users.country_code', count(*) FROM "users" WHERE "country_code" IS NOT NULL AND "country_code" !~ '^[A-Z]{2}$'
UNION ALL SELECT 'sessions.expires_at', count(*) FROM "sessions" WHERE "expires_at" <= "created_at"
UNION ALL SELECT 'sessions.user_id', count(*) FROM "sessions" s LEFT JOIN "users" u ON u.id = s.user_id WHERE u.id IS NULL
UNION ALL SELECT 'email_tokens.kind', count(*) FROM "email_tokens" WHERE "kind" NOT IN ('verify', 'reset')
UNION ALL SELECT 'email_tokens.expires_at', count(*) FROM "email_tokens" WHERE "expires_at" <= "created_at"
UNION ALL SELECT 'email_tokens.user_id', count(*) FROM "email_tokens" t LEFT JOIN "users" u ON u.id = t.user_id WHERE u.id IS NULL
UNION ALL SELECT 'rooms.code', count(*) FROM "rooms" WHERE "code" !~ '^[A-HJ-NP-Z2-9]{8}$'
UNION ALL SELECT 'rooms.status', count(*) FROM "rooms" WHERE "status" NOT IN ('waiting', 'in_game', 'closed')
UNION ALL SELECT 'games.status', count(*) FROM "games" WHERE "status" NOT IN ('waiting', 'in_progress', 'finished')
UNION ALL SELECT 'games.reason', count(*) FROM "games" WHERE "reason" IS NOT NULL AND "reason" NOT IN ('checkmate','resignation','timeout','draw_agreement','aborted','administrative','stalemate','repetition','fifty_moves','insufficient_material')
UNION ALL SELECT 'notifications.type', count(*) FROM "notifications" WHERE "type" NOT IN ('friend_request','friend_accept','game_start','draw','takeback','rematch','admin')
UNION ALL SELECT 'system_settings.key', count(*) FROM "system_settings" WHERE "key" NOT IN ('maxObservers','roomTtlMinutes','notificationRetentionDays','mailDailyLimit')
UNION ALL SELECT 'audit_logs.action', count(*) FROM "audit_logs" WHERE "action" NOT IN ('block','unblock','logout','admin:create','admin:disable');
