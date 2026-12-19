# Chess Application

Шахматная платформа в монорепозитории pnpm + Turborepo. Текущая ветка — `kursach` (урезанная версия от `diplom`: без рейтинга, бота, анализа и задач; подробности — в [`kursach/README.md`](kursach/README.md)).

## Стек

- **Клиент:** React 19, Vite, TypeScript, React Router, TanStack Query, Zustand, React Hook Form; FSD-структура (`app / pages / features / entities / shared`), CSS Modules, ru/en локали, тёмная и светлая темы.
- **Сервер:** NestJS 11, Express, Socket.IO, Prisma + PostgreSQL, Swagger на `/api/docs`, in-process шина событий.
- **Общие контракты:** `packages/shared` (`@chess/shared`) — DTO, типы и имена WebSocket-событий.
- **Инфраструктура:** `docker-compose.yml` с Postgres, Mailpit и pgAdmin; Redis и RabbitMQ не используются.

## Структура

```text
apps/
  client/          # React 19 + Vite, FSD-слои в src/
  server/          # NestJS: auth, profile, game, room, history, friends, notifications, admin
packages/
  shared/          # @chess/shared: контракты и события
docs/              # asyncapi.yaml, runbook.md, гайды, OWASP-чек-лист и дизайн-документы
kursach/           # описание урезанной версии и план этапов
```

## Быстрый старт

Подробно — в [`docs/runbook.md`](docs/runbook.md).

```bash
pnpm install
docker compose up -d                     # postgres :5432, mailpit :1025/:8025, pgAdmin :5050
pnpm prisma:generate
pnpm --filter @chess/server prisma:deploy
pnpm dev                                 # client :5173 + server :3000
```

Перед запуском сервера задайте окружение (`.env` или переменные процесса): обязательны `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`; для писем — `SMTP_HOST`/`SMTP_PORT` (локально Mailpit) или консольный транспорт без `SMTP_HOST`. Полный список — в `docs/runbook.md`.

- Клиент: http://localhost:5173
- API: http://localhost:3000/api/v1 (health: `/api/v1/health`)
- Swagger: http://localhost:3000/api/docs
- WebSocket: `ws://localhost:3000/game`, события — [`docs/asyncapi.yaml`](docs/asyncapi.yaml)

## Проверки

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm --filter @chess/server check:contracts   # контракты @chess/shared
pnpm --filter @chess/server check:auth        # e2e авторизации, нужен сервер и БД
pnpm --filter @chess/server check:e2e         # полный сценарий, нужен сервер и БД
```

## Документация

- [`STATUS.md`](STATUS.md) — что реализовано и что осталось
- [`kursach/README.md`](kursach/README.md) — отличия ветки `kursach` и остаток плана
- [`kursach/chess-platform-plan.md`](kursach/chess-platform-plan.md) — план этапов курсовой
- [`functionality.md`](functionality.md) — описание требований
- [`docs/runbook.md`](docs/runbook.md) — локальный запуск и приёмка
- [`docs/user-guide.md`](docs/user-guide.md), [`docs/admin-guide.md`](docs/admin-guide.md)
- [`docs/asyncapi.yaml`](docs/asyncapi.yaml) — WebSocket-контракт
- [`docs/owasp-checklist.md`](docs/owasp-checklist.md) — OWASP Top 10
- [`DESIGN.md`](DESIGN.md) — визуальный мир «Клубный стол»
