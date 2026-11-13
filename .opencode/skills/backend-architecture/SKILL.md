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

## Слои

- Домен не импортирует Nest, Prisma, `chess.js` и HTTP. Инварианты и смена состояния живут в агрегате. Репозиторий в домене — интерфейс, не класс.
- Сценарий в `application`: найти агрегат, вызвать метод, сохранить, опубликовать `domainEvents` и вызвать `clearEvents()`. Так уже делают `RoomService` и `GameService`.
- Инфраструктура реализует интерфейс домена. В модуль подключается через `provide: TOKEN, useClass: PrismaXRepository`. In-memory классы не подключать и не плодить новые.
- Presentation тонкая: DTO с `class-validator`, вызов сервиса, `Presenter.toDto`. Доменный `Error` на границе превращать в `BadRequestException` / `NotFoundException`, не отдавать сырой 500.
- `userId` брать из access-токена (`UseAuth`, `CurrentUser`), не из тела запроса и не из payload сокета.

Чужой модуль — через интерфейс приложения (`IGameClient` + `MonolithGameClient`). Новый импорт агрегата или репозитория из соседнего `domain/` не добавлять. `UserId` и `GameId` в `room` уже есть; новые такие связи не размазывать.

Правила шахмат считает `chess.js` в application. Агрегат принимает уже проверенный ход и следующий FEN.

Контракты ответа, которые видит клиент, брать из `@chess/shared`. Свой дубль DTO не писать.

## KISS, YAGNI, DRY

- Один сценарий — методы на существующем сервисе. Новый сервис, шина, фабрика или базовый класс — только если без этого дублируется уже написанное.
- Повторяющееся правило — один метод агрегата. Повторяющийся SQL — один метод репозитория.
- Не добавлять подписчиков событий, часы, спецификации и второй репозиторий, пока задача этого не требует.
- Prisma-схема без внешних ключей между модулями. Связь id проверяет приложение.
- Секреты и `DATABASE_URL` только из env. Дефолтные JWT-строки не тащить в новый код.

Nest-модуль регистрировать в `AppModule` тем же списком, что `AuthModule`, `GameModule`, `RoomModule`. `PrismaService` и `EVENT_BUS` брать из глобального `SharedModule`, второй провайдер `PrismaService` не объявлять.
