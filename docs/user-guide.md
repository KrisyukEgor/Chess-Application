# Руководство пользователя

Клиент: http://localhost:5173, API: http://localhost:3000/api/v1, Swagger: http://localhost:3000/api/docs.
События партии описаны в [asyncapi.yaml](asyncapi.yaml).

## Вход и регистрация

| Экран | Путь | Что делать |
| --- | --- | --- |
| Регистрация | `/register` | email, имя пользователя, пароль и согласие на обработку данных. Пароль 8–64 символа, хотя бы одна буква и одна цифра; имя — 3–20 символов (`a-z`, `A-Z`, `0-9`, `_`, `-`). |
| Подтверждение e-mail | `/confirm-email?token=...` | Перейти по ссылке из письма. Без подтверждения вход невозможен (`EMAIL_NOT_VERIFIED`). Письмо приходит в outbox (для локальной разработки — таблица `EmailOutbox`). |
| Вход | `/login` | email или имя пользователя + пароль. Access-токен живёт 15 минут, refresh — cookie на 30 дней с ротацией. |
| Забыл пароль | `/forgot-password`, `/reset-password?token=...` | Запрос сбрасывает пароль по ссылке из письма и завершает все сессии. |
| Приватность | `/privacy` | Текст согласия. |

REST: `POST /auth/register`, `POST /auth/verify-email`, `POST /auth/login`, `POST /auth/refresh`,
`POST /auth/logout`, `POST /auth/logout-all`, `POST /auth/password/forgot`,
`POST /auth/password/reset`, `GET /auth/sessions`, `DELETE /auth/sessions/:id`.

## Главная и партия

| Экран | Путь | Что делать |
| --- | --- | --- |
| Главная | `/` | Создать комнату, ввести код друга, посмотреть список приглашений. |
| Комната | `/room`, `/room/:id` | Создать комнату с цветом и контролем времени, сесть за доску; приглашённый заходит по коду. |

REST: `POST /rooms` (`creatorColor`, `timeControl`, `allowObservers`), `GET /rooms/code/:code`,
`GET /rooms/:id`, `POST /rooms/:id/join` (`role: white|black|observer`),
`POST /rooms/:id/leave`, `POST /rooms/:id/cancel`. Как только оба игрока заняли места,
создаётся партия и в ответе комнаты появляется `gameId`.

Игра идёт по WebSocket в namespace `/game`: `game:join` → `game:state`; ходы
`game:move`, сдача `game:resign`, отмена `game:abort`, ничья `game:draw-*`,
отзыв хода `game:takeback-*`, пинг `game:ping/pong`; ошибки приходят в `game:error`.
Все поля и примеры — в AsyncAPI. Рематч после окончания партии — HTTP:
`POST /rooms/:id/rematch` и `POST /rooms/:id/rematch/accept`.

## Друзья и приглашения

| Экран | Путь | Что делать |
| --- | --- | --- |
| Друзья | `/friends` | Поиск игрока, заявка в друзья, принятие/отклонение, блокировка, приглашение в игру. |

REST: `GET /friends/search?q=`, `GET /friends`, `GET /friends/requests?direction=incoming|outgoing`,
`POST /friends/requests` (`{userId}`), `POST /friends/requests/:id/{accept,decline,cancel}`,
`POST /friends/invitations` (`{userId, color, timeControl}`),
`GET /friends/invitations?direction=...`, `POST /friends/invitations/:id/{accept,decline,cancel}`,
`GET /friends/:id/games`, `POST /friends/:id/block`, `DELETE /friends/:id/block`, `DELETE /friends/:id`.

Приглашение может принять только друг: сначала примите заявку в друзья, затем приглашение.
Принятие приглашения создаёт комнату и возвращает `roomId`/`roomCode`.

## История, профиль, уведомления

| Экран | Путь | Что делать |
| --- | --- | --- |
| История | `/history`, `/history/:id` | Фильтры по результату, категории, цвету, датам; просмотр партии с ходами и часами. |
| Профиль | `/profile`, `/profiles/:id` | Своё имя и страна; публичный профиль без рейтинга. |
| Уведомления | `/notifications` | Список (20 на страницу), непрочитанные, настройки по типам, «прочитать все». |

REST: `GET /games` (page/result/category/color/from/to/opponent), `GET /games/:id`,
`GET /games/:id/pgn`, `GET /games/export`, `POST /games/import` (`{pgn}`),
`GET /profile/me`, `PATCH /profile/me`, `GET /profiles/:id`, `GET /countries`,
`GET /notifications`, `GET /notifications/unread-count`, `GET/PATCH /notifications/settings`,
`POST /notifications/:id/read`, `POST /notifications/read-all`, `DELETE /notifications/:id`.

Административные экраны доступны только пользователям с ролью `admin` — см. [admin-guide.md](admin-guide.md).
