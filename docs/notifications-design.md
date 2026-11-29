# Уведомления — kursach

Согласовано 29 ноября 2026 года.Backend + UI, без RabbitMQ и Web Notifications.

## Данные

- `notifications`: id, userId, type, title, body, `key` (уникальный для идемпотентности), readAt, createdAt.
- `notification_settings`: userId + type → enabled; типы: friend_request, friend_accept, game_start, draw, takeback, rematch, admin.
- Хранение 30 дней; очистка фоновой задачей раз в сутки.

## Backend

Модуль `notifications` в четырёх слоях, `@Global()`, экспортирует `NotificationService` и порт `NOTIFICATION_CLIENT`.

- `GET /notifications` — список по 20, до и после ID; `GET /notifications/unread-count`.
- `POST /notifications/:id/read`, `POST /notifications/read-all`, `DELETE /notifications/:id`.
- `GET /notifications/settings`, `PATCH /notifications/settings` — включение по типам.
- `INotificationClient.notify(userId, type, title, body, key?)` — идемпотентная вставка по `key`, respected настроек получателя.

Источники событий: заявки и ответы друзей, блокировка/разблокировка администратором, старт партии и реванш из комнат, предложение ничьи/takeback из игры. Приглашения и события анализа не реализованы — их нет в урезанной версии.

## Ошибки

Чужое уведомление — `404`; невалидный тип настройки — `400`. Дубли по `key` не создают копий.

## Observer

Уведомления не вызываются напрямую из других модулей. Источники публикуют доменные события в `EVENT_BUS` (`IEventBus.publish`), а `NotificationEventSubscriber` подписывается на них при старте приложения и превращает событие в уведомление через `NotificationService.notify`. Порт `NOTIFICATION_CLIENT` удалён.

События: `FriendRequestSentEvent`, `FriendRequestAcceptedEvent` (friends), `UserBlockedEvent`, `UserUnblockedEvent` (admin), `RoomGameStartedEvent` и новые `RematchRequestedEvent`/`RematchAcceptedEvent` (room), `DrawOfferedEvent`, `TakebackRequestedEvent` (game). Подписчик импортирует события только через публичные баррели модулей. Ключ идемпотентности берётся из `aggregateId` события.

## Frontend

Экран `/notifications`: список, счётчик непрочитанных, «прочитать всё», удаление, настройки по типам. В шапке значок с числом непрочитанных; обновление раз в 15 секунд через React Query.

## Тесты

Идемпотентность по `key`, настройки, права доступа, прочтение и очистка; API контракт и экран на демо-данных. Проверки: тесты, typecheck, сборка, lint, prisma validate.
