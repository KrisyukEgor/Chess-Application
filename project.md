# Разбор проекта Chess Application

Срез на 12 ноября 2026, ветка `cursor/rooms-prisma-docker`.

Монорепозиторий курсовой шахматной платформы. Сейчас это бэкенд с регистрацией, комнатами и партией плюс пустой фронт, который только проверяет, что API отвечает. README описывает старый каркас и уже не совпадает с кодом.

## Как устроен репозиторий

pnpm workspaces и Turborepo. Пакеты:

| Пакет | Роль |
| --- | --- |
| `apps/client` (`@chess/client`) | React 19 + Vite. Один экран. |
| `apps/server` (`@chess/server`) | NestJS 11, Express, Socket.IO, Prisma, chess.js. |
| `packages/shared` (`@chess/shared`) | Общие типы доски, комнаты и имена websocket-событий. |

Корень: `pnpm dev` / `pnpm build` через turbo. Сервер слушает порт 3000, клиент — 5173. Vite проксирует только префикс `/api` на бэкенд.

Запуск в разработке:

1. Поднять Postgres: `docker compose up postgres` (пользователь `chess`, база `chess_db`, пароль по умолчанию `chess_password`).
2. Задать `DATABASE_URL` для Prisma.
3. `pnpm install`, `pnpm prisma:generate`, `pnpm prisma:migrate`.
4. `pnpm dev`.

Swagger: `http://localhost:3000/api/docs`. Проверка живости: `GET /api/health`. Демо-состояние доски: `GET /api/chess/initial-state` — захардкоженный FEN, не партия из базы.

## Клиент

`apps/client/src/App.tsx` один раз запрашивает `/api/chess/initial-state` и печатает JSON. Доски, логина, комнат и сокета нет. Зависимости: React и `@chess/shared`.

Dockerfile клиента собирает зависимости и запускает `pnpm dev --host`. Это режим разработки внутри контейнера, не production-сборка. В `docker-compose.yml` сервис frontend закомментирован.

## Общий пакет

`packages/shared/src/types/chess.ts` — цвет, фигура, клетка, ход, `GameStateDto`, `RoomDto`, статусы партии и комнаты.

`packages/shared/src/events.ts` — события сокета: `game:join`, `game:move`, `game:resign`, `game:state`, `game:error`.

Клиент резолвит `@chess/shared` алиасом Vite прямо в исходники. Сервер зависит от собранного `dist`.

## Сервер

Точка входа `apps/server/src/main.ts`: cookie-parser, CORS с `credentials`, глобальный `ValidationPipe` (`whitelist` + `transform`), кастомный Socket.IO-адаптер, Swagger.

Модули в `AppModule`: `ConfigModule`, `SharedModule`, `AuthModule`, `GameModule`, `RoomModule`.

Конфиг (`shared/config/env.config.ts`): порт, `NODE_ENV`, JWT access/refresh. Если секреты не заданы, подставляются фиксированные dev-строки.

Слои внутри каждого модуля одни и те же:

- `domain` — агрегаты, value object, интерфейс репозитория, доменные события.
- `application` — сервис сценария и токены DI.
- `infrastructure` — Prisma (и запасные in-memory классы, которые в модуль не подключены).
- `presentation` — контроллер, DTO, presenter. У партии ещё gateway.

Общая база в `shared/domain`: `Entity`, `AggregateRoot`, `ValueObject`, `DomainEvent`, UUID. Шина событий — `InMemoryEventBus` на `EventEmitter`. На неё никто не подписан: события пишутся в лог и пропадают. `createGame` события шины не публикует; `makeMove`, `resign` и методы комнаты публикуют.

### Auth

`POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`.

Пароль — bcrypt. Access-токен уходит в теле ответа, refresh — в httpOnly-cookie `refreshToken` (7 дней, `secure` только в production). Refresh сверяется и с подписью JWT, и с токеном, сохранённым у пользователя. Logout доступен только с access-токеном и стирает refresh.

Username при регистрации берётся из части email до `@`. В схеме `username` уникален, отдельной проверки коллизии нет: два `a@x` и `a@y` упадут на уникальном индексе.

Гварды `HttpAuthGuard` и `WsAuthGuard` есть. HTTP-гвард используется только на logout. Сокетный гвард нигде не повешен.

### Комнаты

`Room` — агрегат на двоих. Статусы: `waiting`, `in_game`, `closed`.

| Метод | Путь | Что делает |
| --- | --- | --- |
| GET | `/rooms` | Комнаты в `waiting`. |
| POST | `/rooms` | Создать. Тело: `hostId`, `name`. |
| GET | `/rooms/:id` | Одна комната. |
| POST | `/rooms/:id/join` | Гость. Тело: `userId`. |
| POST | `/rooms/:id/leave` | Хост закрывает комнату, гость выходит. |
| POST | `/rooms/:id/start` | Только хост, только если есть гость. |

Старт зовёт `MonolithGameClient`: создаёт партию с белыми = хост, чёрными = гость, пишет `gameId` в комнату. Клиент игр — обёртка над `GameService` в том же процессе, чтобы модуль комнаты не собирал агрегат `Game` сам. При этом домен комнаты всё равно импортирует `UserId` из auth и `GameId` из game.

Ошибки агрегата — обычный `Error`. Nest отдаст их как 500, не как 400. `BadRequestException` бросает только сервис (не хост, нет гостя).

Контроллер не проверяет, что `userId` — это текущий пользователь. Любой может создать комнату или войти от чужого id.

### Партия

Правила считает `chess.js`. Агрегат `Game` хранит игроков, FEN, очередь хода, список ходов, статус и победителя. Ход в агрегате не проверяется: сервис сначала гоняет ход через `chess.js`, потом кладёт новый FEN в агрегат.

REST: только `POST /games` с `userId` в теле. Создаётся партия, где этот пользователь — белые, чёрных ещё нет.

Игра по сокету, namespace `/game`:

- `game:join` — сокет входит в комнату `game:{id}`. Если чёрных нет и `userId` не белые, игрок садится чёрными. Всем в комнате уходит `game:state`.
- `game:move` — ход только того, чей сейчас ход, только в статусе `in_progress`. Нелегальный ход — `game:error` этому сокету.
- `game:resign` — сдавшийся проигрывает.

`userId` приходит в payload сокета, токен не проверяется.

`GamePresenter` всегда отдаёт `isCheck: false`. Мат и ничья выводятся только из финального статуса, не из позиции. Причины ничьи (тройня, материал, пат) в сервисе схлопываются в `stalemate`. Поля времени в таблице `games` есть, часов в домене нет.

В схеме `rooms.game_id` уникален, а уход гостя из уже начатой комнаты возвращает статус в `waiting` и не обнуляет `gameId`. Повторный старт домен запретит (`status !== waiting` после ухода гостя из `in_game` как раз становится `waiting` — тогда старт создаст новую партию, а старый `game_id` перезапишется). Связь «комната — одна партия» при уходе из игры не держится.

### База

PostgreSQL, Prisma 6. Три таблицы без внешних ключей: `users`, `rooms`, `games`. Вторая миграция специально сняла FK с `rooms.host_id`, `rooms.guest_id` и `rooms.game_id`, чтобы модули не держали связи в БД. Целостность id на стороне приложения, база её не проверяет.

Подключены `PrismaUserRepository`, `PrismaGameRepository`, `PrismaRoomRepository`. Рядом лежат `InMemoryGameRepository` и `InMemoryRoomRepository` — в модули не воткнуты.

`PrismaService` объявлен и в `SharedModule`, и ещё раз в `AuthModule`. У auth получается свой клиент, у игр и комнат — клиент из shared. Два пула на один процесс.

`pnpm-workspace.yaml` ставит `prisma` и `@prisma/client` в `allowBuilds: false`. Генерация клиента в postinstall не идёт, её надо вызывать `pnpm prisma:generate` отдельно. Dockerfile сервера это делает.

В compose поднят только Postgres. Сервисы backend и frontend закомментированы. Серверный образ — multi-stage: prisma generate, сборка shared и server, `node dist/main.js`. Миграции при старте контейнера не накатываются.

## Поток, который код уже умеет

1. Регистрация и логин, access в ответе, refresh в cookie.
2. Хост создаёт комнату своим user id.
3. Гость присоединяется своим user id.
4. Хост вызывает start: в базе появляется партия, комната переходит в `in_game`.
5. Оба сокета шлют `game:join`, потом ходы `game:move`. Состояние рассылается в комнату сокета.
6. Сдача — `game:resign`.

Фронт этот поток не вызывает.

## Чего нет

- Тестов.
- Доски, авторизации и лобби на клиенте.
- Проверки личности на `/rooms`, `/games` и в сокете.
- Подписчиков доменных событий.
- Часов, несмотря на колонки `*_player_time_ms`.
- Актуального README и `.env.example`.
- Глобального префикса API: `/api/*` только у health и демо-доски, остальное висит в корне (`/auth`, `/rooms`, `/games`). Прокси Vite их не прокинет.

## Риски, если продолжать с этого места

Секреты JWT по умолчанию и пароль Postgres в compose годятся только для локальной машины. `userId` с клиента — это идентификатор игрока: без гварда на комнатах и сокете партия не привязана к тому, кто залогинен. `isCheck: false` сломает любой UI, который верит DTO. Два `PrismaService` и шина без подписчиков — мёртвый вес, не вторая архитектура.
