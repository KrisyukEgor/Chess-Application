# Целостность БД по спецификации (доработка текущей схемы)

## Цель и архитектура

Приблизить текущую Prisma-схему к инвариантам спецификации, **не меняя модель данных приложения**. Вместо 1:1-переноса 26 таблиц создаётся одна миграция с CHECK-ограничениями, индексами, внутримодульными FK, функциями и триггером под реальные значения домена. Скрипт `prisma/verify-integrity.sql` проверяет наличие объектов и показывает строки, не прошедшие NOT VALID-проверки.

Стек: PostgreSQL 16, Prisma 6, `@chess/shared` как источник енумов. Исходная спека — 43 листинга в задаче.

## Глобальные ограничения

- Межмодульных FK нет (`backend-architecture`): FK добавлены только `sessions`/`email_tokens` → `users` внутри auth.
- Все CHECK/FK — `NOT VALID`: деплой не падает на существующих данных, но новые строки проверяются. Валидация вручную после проверки данных.
- Значения CHECK берутся из кода, а не дословно из спеки:
  - `users.role`: `player|admin`;
  - `rooms.status`: `waiting|in_game|closed`; `creator_color`: `w|b`;
  - `games.status`: `waiting|in_progress|finished`; `winner`: `w|b|draw|NULL`; `reason` — 10 значений `Reason` из `@chess/shared`;
  - `email_tokens.kind`: `verify|reset`;
  - типы уведомлений: 7 значений из `notification.service.ts`;
  - ключи настроек и диапазоны: 4 ключа из `admin.service.ts`;
  - `audit_logs.action`: `block|unblock|logout|admin:create|admin:disable` (последние два пишут скрипты `admin-create.mjs` и `admin-disable.mjs`).
- Новые таблицы-дубли (`game_players`, `moves`, `game_messages`, `email_queue`, `time_controls`, `refresh_tokens` и др.), процедуры поверх доменной логики и роль `chess_app` не создаются: код их не использует.
- Prisma-схема обновлена только там, где индекс можно выразить (`Session.refreshTokenHash @unique`). Частичные и expression-индексы, CHECK, функции и триггеры в `schema.prisma` не отражаются.

## Данные

`migration.sql`: CHECK на форматы кодов и цвета, перечисления статусов, диапазоны времени (1–180 мин, инкремент 0–60 с), уникальные пары друзей/блокировок/приглашений, один `waiting`-room на создателя, уникальный refresh-token hash, `expires_at > created_at`, `finished_at >= started_at`. Функции: `time_category`, `is_blocked_pair`, `player_stats`, `purge_expired`. Триггер `rooms_observers_limit` читает `maxObservers` из `system_settings`; триггер неизменяемости `audit_logs` уже существовал.

## Ошибки и проверки

- DDL идемпотентен (`DROP ... IF EXISTS`, `CREATE OR REPLACE`), повторное применение безопасно.
- Риск: уникальные индексы (`idx_friend_requests_pair`, `idx_friendships_pair`, `idx_rooms_waiting_creator`) упадут, если в БД уже есть конфликтующие строки — проверить перед деплоем.
- Риск: Prisma `migrate dev` может предложить удалить частичные/expression-индексы, которые не умеет отражать; `migrate deploy` их сохраняет.
- Проверка: `prisma validate`, `pnpm build`, `pnpm lint`, `verify-integrity.sql` на живой БД.

## План

- [x] Согласовать подход (доработка текущей схемы, без дублей).
- [x] Написать `apps/server/prisma/migrations/20261130150000_spec_integrity/migration.sql`.
- [x] Написать `apps/server/prisma/verify-integrity.sql`.
- [x] Синхронизировать `schema.prisma` с уникальным индексом сессий.
- [ ] Применить миграцию на живой БД и прогнать проверочный скрипт.
