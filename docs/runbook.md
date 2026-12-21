# Runbook — локальный запуск и приёмка

Краткая инструкция для ветки `kursach`. RabbitMQ, CI и бэкапы в проекте не используются.

## 1. Подготовка

```bash
pnpm install
docker compose up -d                 # postgres :5432 + mailpit (:1025/:8025) + pgAdmin :5050
```

`apps/server/.env` (или окружение процесса):

```dotenv
DATABASE_URL=postgresql://chess:chess_password@localhost:5432/chess_db?schema=public
JWT_ACCESS_SECRET=<случайная строка>
JWT_REFRESH_SECRET=<другая случайная строка>
PORT=3000
CLIENT_URL=http://localhost:5173
MAIL_FROM="Chess Platform <no-reply@chess.local>"
SMTP_HOST=127.0.0.1
SMTP_PORT=1025
SMTP_SECURE=false
```

Обязательны `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` — иначе сервер
упадёт на старте с сообщением «Не заданы переменные окружения». Заполненный `SMTP_HOST`
включает реальную отправку через `SmtpMailer`: в разработке это локальный Mailpit,
письма видны в веб-инбоксе http://localhost:8025. Если `SMTP_HOST` пуст, используется
`ConsoleMailer` и письма только печатаются в лог сервера; в обоих случаях копия
остаётся в таблице `EmailOutbox`.

pgAdmin доступен на http://localhost:5050. Логин/пароль по умолчанию —
`admin@chess-app.dev` / `admin` (переопределяются переменными `PGADMIN_EMAIL` и
`PGADMIN_PASSWORD`). Домен должен быть «обычным» — pgAdmin отклоняет `.local` и другие
зарезервированные зоны при проверке адреса. Подключение к `postgres:5432` / `chess_db` предзадано через
`docker/pgadmin/servers.json`; пароль БД в нём — значение по умолчанию из compose,
если меняешь `POSTGRES_PASSWORD`, поправь и этот файл.

```bash
pnpm prisma:generate                         # сгенерировать Prisma Client
pnpm --filter @chess/server prisma:deploy    # prisma migrate deploy
```

## 2. Запуск

```bash
pnpm dev                 # turbo: client :5173 + server :3000
# или по отдельности:
pnpm dev:backend
pnpm dev:frontend
```

- API: http://localhost:3000/api/v1 (health: `/api/v1/health`)
- Swagger: http://localhost:3000/api/docs (ссылка на AsyncAPI — в описании)
- WebSocket: `ws://localhost:3000/game`, схема событий — `docs/asyncapi.yaml`
- Клиент: http://localhost:5173 (Vite проксирует `/api` на `:3000`)

Сервисы `backend`/`frontend` в `docker-compose.yml` закомментированы: приложение
запускается локально через pnpm, в Docker поднимается только БД.

### Тестовые учётные записи

При старте сервер создаёт или восстанавливает три тестовые учётные записи:

| Роль | Email | Username | Пароль |
| --- | --- | --- | --- |
| Игрок | `player1@example.com` | `player1` | `Passw0rd123` |
| Игрок | `player2@example.com` | `player2` | `Passw0rd123` |
| Администратор | `admin@example.com` | `admin_test` | `Passw0rd123` |

Войти можно по email или username.

## 3. Проверки

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm --filter @chess/server build          # если менялся main.ts
node --check apps/server/scripts/acceptance-full.mjs
node --check apps/server/scripts/contract-check.mjs

pnpm --filter @chess/server check:contracts # контракты @chess/shared, без сервера
pnpm --filter @chess/server check:auth      # e2e авторизации, нужен сервер и БД
pnpm --filter @chess/server check:e2e       # полный сценарий, нужен сервер и БД
```

E2E-скрипты обращаются к `http://localhost:3000` (переопределяется `BASE_URL`). Если
сервер недоступен, скрипт печатает понятное сообщение и завершается с кодом 1. Сценарии
создают тестовых пользователей с уникальным суффиксом; при неудачной уборке данные
остаются в БД (в консоли будет напечатан email для ручной очистки).

## 4. Типовые проблемы

| Симптом | Проверка / действие |
| --- | --- |
| `Не заданы переменные окружения: ...` | Добавить три обязательных env-переменных и перезапустить сервер. |
| `P2015 / P2021` при запросе | Не применены миграции: `pnpm --filter @chess/server prisma:deploy`. |
| `EMAIL_NOT_VERIFIED` | Открой инбокс Mailpit http://localhost:8025, скопируй ссылку `confirm-email?token=...` из письма «Подтверждение почты» и вызови `POST /api/v1/auth/verify-email`. Токен из таблицы `EmailOutbox` — запасной вариант. |
| Письма не приходят | Проверь, что контейнер `chess-mailpit` запущен, `SMTP_HOST=127.0.0.1` и `SMTP_PORT=1025`, затем перезапусти сервер. Без `SMTP_HOST` письма идут только в лог. |
| `ECONNREFUSED 3000` в e2e | Сервер не запущен или слушает другой порт; задать `BASE_URL`. |
| `game:error` с кодом `FORBIDDEN` | Ход вне очереди или нет доступа к партии; проверьте `game:state` и `game:join`. |

## 5. Администрирование

Создание/отзыв прав — `admin:create` / `admin:disable`, экраны и REST — в
[admin-guide.md](admin-guide.md). Вопросы безопасности — [owasp-checklist.md](owasp-checklist.md).
