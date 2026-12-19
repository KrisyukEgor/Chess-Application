---
name: backend-architecture
description: >-
  Строит и меняет NestJS-бэкенд Chess Application в текущих слоях чистой
  архитектуры и DDD (domain, application, infrastructure, presentation),
  держась KISS, YAGNI и DRY. Use when editing apps/server, adding an endpoint,
  a module, Prisma, a websocket handler, or when the user mentions backend,
  NestJS, DDD, clean architecture, rooms, games, or auth.
---

# Backend

Меняй `apps/server`, не выдумывая новую раскладку. Новый код ложится в тот же модуль и те же четыре слоя, что `auth`, `game`, `room`.

## Куда класть файл

```
apps/server/src/<module>/
  domain/            агрегат, entity, value object, события, интерфейс репозитория
  application/       сервис сценария, Symbol-токены
  infrastructure/    Prisma-репозиторий, адаптер к другому модулю
  presentation/      controller, gateway, dto, presenter, guard
  <module>.module.ts
```

Общее для всех модулей — только `src/shared`: базовые `AggregateRoot` / `Entity` / `ValueObject`, `PrismaService`, `EVENT_BUS`, конфиг. Второй такой каркас не заводить.

Импорты через `@/`. Наружу модуля — баррель `index.ts`, как сейчас.

## Структура папок

Каждый каталог слоя и подкаталог домена открывается своим `index.ts`:

```
<module>/
  domain/
    aggregate-roots/index.ts
    entities/index.ts
    events/index.ts
    value-objects/index.ts
    *.repository.interface.ts
    index.ts
  application/index.ts
  infrastructure/index.ts
  presentation/
    dto/index.ts
    decorators/index.ts
    guards/index.ts
    index.ts
  <module>.module.ts
  index.ts
```

- В корне модуля только `<module>.module.ts` и `index.ts`; сервисы — в `application/`.
- Папка создаётся только вместе с файлом; пустых каталогов не держать.
- `infrastructure/index.ts` экспортирует все репозитории и фабрики, которые подключает модуль.
- `presentation/index.ts` экспортирует controller, gateway, presenter, dto, decorators и guards.
- `shared` — исключение: корневого `index.ts` нет, наружу открываются слои (`@/shared/domain`, `@/shared/infrastructure`, `@/shared/application`, `@/shared/config`).

### Группировка файлов

- 2–7 связанных файлов держи в одной папке. Делить на подпапки по одному файлу не нужно.
- Если в каталоге больше 7 файлов без `index.ts`, сгруппируй их по ответственности: `services/`, `email/`, `repositories/`, `mailer/`, `dto/`.
- Группа — по смыслу, а не по типу файла. Тест остаётся рядом с кодом, который проверяет.
- У каждой новой подпапки свой `index.ts`; баррель родителя экспортирует её, импорты обновляются на новый путь.
- Не создавай `common/`, `utils/`, `helpers/` и другие свалки: группа должна называть ответственность.

Пример разросшегося `auth/application/`:

```
application/
  auth.constants.ts
  auth.types.ts
  email/
    email-queue.service.ts
    email.ports.ts
    email.templates.ts
    index.ts
  services/
    auth-cleanup.service.ts
    auth.service.ts
    session.service.ts
    token.service.ts
    index.ts
  index.ts
```

После каждого запроса сверяй дерево, а не только изменённые файлы:

```bash
find apps/server/src -type f | sort
```

## Слои

- Домен не импортирует Nest, Prisma, `chess.js` и HTTP. Инварианты и смена состояния живут в агрегате. Репозиторий в домене — интерфейс, не класс.
- Сценарий в `application`: найти агрегат, вызвать метод, сохранить, опубликовать `domainEvents` и вызвать `clearEvents()`. Так уже делают `RoomService` и `GameService`.
- Инфраструктура реализует интерфейс домена. В модуль подключается через `provide: TOKEN, useClass: PrismaXRepository`. In-memory классы не подключать и не плодить новые.
- Presentation тонкая: DTO с `class-validator`, вызов сервиса, `Presenter.toDto`. Доменный `Error` на границе превращать в `BadRequestException` / `NotFoundException`, не отдавать сырой 500.
- `userId` брать из access-токена (`UseAuth`, `CurrentUser`), не из тела запроса и не из payload сокета.

Чужой модуль — через интерфейс приложения (`IGameClient` + `MonolithGameClient`). Новый импорт агрегата или репозитория из соседнего `domain/` не добавлять. `UserId` и `GameId` в `room` уже есть; новые такие связи не размазывать.

Правила шахмат считает `chess.js` в application. Агрегат принимает уже проверенный ход и следующий FEN.

Контракты ответа, которые видит клиент, брать из `@chess/shared`. Свой дубль DTO не писать.

## Тесты

- Jest (`apps/server/jest.config.js`, `testRegex: src/.*\.spec\.ts$`), тест лежит рядом с кодом: `*.spec.ts` рядом с сервисом, агрегатом, value object, DTO, gateway, репозиторием.
- Домен тестируется без Nest и БД; application — с рукописными fake/in-memory реализациями интерфейсов репозиториев и `IEventBus` (как `FakeGameRepository` и `FakeEventBus` в `game.service.spec.ts`). Новые библиотеки для моков не добавлять.
- Gateway проверяется с fake socket и fake server (`game.gateway.spec.ts`); репозитории — с объектом-заглушкой `PrismaService` (`prisma-user.repository.spec.ts`).
- Покрывай один рискованный сценарий, а не всё подряд: инвариант агрегата, граничный ход/время, права доступа, повторная доставка, ошибку на границе, исправленный баг. Тест должен падать при поломке поведения.
- Проверки: `pnpm --filter @chess/server test` (один файл — `pnpm --filter @chess/server test -- game.service`), `pnpm --filter @chess/server typecheck`, `pnpm lint`. Скрипты `check:contracts` (статическая сверка DTO/событий `@chess/shared`) и `check:auth`/`check:e2e` (нужны запущенный сервер и PostgreSQL) — для интеграционной приёмки.

## WebSockets

- Namespace `/game` обслуживает `GameGateway` в `presentation`; он тонкий: валидирует payload, берёт `userId` из access-токена (`@UseWsAuth`, `@CurrentUser('sub')`), вызывает `GameService` и рассылает `game:state` в комнату `game:<gameId>`. Правила игры и запись в БД остаются в application/domain.
- Имена событий и payload-типы — только из `WS_EVENTS` и DTO `@chess/shared`; DTO сокета валидируются `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`. Публичный контракт событий описан в `docs/asyncapi.yaml` — меняешь событие, обновляй и его.
- `game:join` проверяет доступ (`IGameAccessClient`) и всегда отвечает полным `game:state`; после действия состояние получают все в комнате, ошибка (`game:error`) и актуальный `game:state` — только инициатору. `game:ping`/`game:pong` служат для RTT. Завершённые партии рассылаются подпиской на `GameFinishedEvent` в `onModuleInit`.
- Сервер одноэкземплярный: подписки комнат живут в памяти процесса, без Redis, RabbitMQ и presence. Не добавляй второй gateway, свою шину или хранение партии в сокет-слое.
- Клиентский сокет и его события — в `entities/game` (подробности в `frontend-fsd`), не дублируй имена событий строками.

## Prisma

- Схема — `apps/server/prisma/schema.prisma`, миграции — `apps/server/prisma/migrations/*`; применённые миграции не редактировать, новое изменение схемы — новая миграция (`pnpm --filter @chess/server prisma:migrate`), на окружении — `prisma:deploy`. После изменения схемы — `pnpm --filter @chess/server prisma:generate`.
- Таблицы и колонки в snake_case через `@@map`/`@map`; внешних ключей между модулями нет — связь по id проверяет application. Уникальные ограничения и индексы держи под реальные запросы и фильтры.
- `PrismaService` один, из `SharedModule`; репозитории (`Prisma*Repository`) — только в `infrastructure` и подключаются через `provide: TOKEN, useClass: ...`. В модуле не должно быть in-memory или «сырых» дублей репозитория; новый репозиторий — только когда правда нужна новая реализация интерфейса домена.
- Репозиторий переводит строки БД в доменные агрегаты/entity/VO и обратно; JSON-поля (`moves` и т.п.) разбирай и валидируй на границе. Несколько связанных записей меняй в транзакции; массовые операции — без N+1 и запроса на каждый элемент.
- Секреты и `DATABASE_URL` — только из env (`assertRequiredEnv`). В тестах репозиториев подменяй `PrismaService` простым объектом с `jest.fn()`, без реальной БД.

## KISS, YAGNI, DRY

- Один сценарий — методы на существующем сервисе. Новый сервис, шина, фабрика или базовый класс — только если без этого дублируется уже написанное.
- Повторяющееся правило — один метод агрегата. Повторяющийся SQL — один метод репозитория.
- Не добавлять подписчиков событий, часы, спецификации и второй репозиторий, пока задача этого не требует.
- Prisma-схема без внешних ключей между модулями. Связь id проверяет приложение.
- Секреты и `DATABASE_URL` только из env. Дефолтные JWT-строки не тащить в новый код.

Nest-модуль регистрировать в `AppModule` тем же списком, что `AuthModule`, `GameModule`, `RoomModule`. `PrismaService` и `EVENT_BUS` брать из глобального `SharedModule`, второй провайдер `PrismaService` не объявлять.
