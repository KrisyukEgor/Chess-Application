# OWASP Top 10 — фактический статус Chess Application

Оценка по коду ветки `kursach` на 20 декабря 2026 года. «Есть» — реализовано в коде,
«Нет» — не реализовано или реализовано частично. CI и внешние сканеры в проекте
намеренно не используются.

| Категория | Статус | Что в коде / что осталось |
| --- | --- | --- |
| A01 broken access control / нарушение контроля доступа | Есть (частично) | `UseAuth()` + `HttpAuthGuard`, `WsAuthGuard` и `AdminGuard`; проверка доступа к партии через `IGameAccessClient`; операции с друзьями/приглашениями проверяют владельца; лимиты «одна ожидающая комната и одна активная партия» и удаление учётки по паролю реализованы. Нет: rate limit на WebSocket-команды и соединения. |
| A02 cryptographic failures / криптографические ошибки | Есть | bcryptjs (cost 12) с SHA-256-прехэшем пароля; JWT `accessSecret`/`refreshSecret` читаются из env и обязательны (`assertRequiredEnv`); refresh-токен хранится хэшем, ротируется и отзывается всей семьёй при повторном использовании. Нет: ротации секретов и аппаратного хранилища. |
| A03 injection / инъекции | Есть | Все запросы к БД через Prisma (параметризованные запросы), DTO проходят `ValidationPipe({ whitelist: true, transform: true })` на HTTP и в WebSocket-шлюзе. Ввод PGN — текст, парсер ограничен по размеру/числу партий. |
| A04 insecure design / небезопасный дизайн | Есть (частично) | Подтверждение e-mail, consent при регистрации, блокировка аккаунта, TTL комнат и приглашений, лимиты комнат и активных партий, самоудаление аккаунта по паролю. |
| A05 security misconfiguration / неверная конфигурация | Нет (есть дыры) | `app.enableCors({ origin: true, credentials: true })` — любой origin; нет `helmet`/security-заголовков; Swagger открыт на `/api/docs`; refresh-cookie `httpOnly` + `sameSite: strict`, но `secure` только при `NODE_ENV=production`. Нужно: whitelist origin'ов, security headers, выключить/docs в проде. |
| A06 vulnerable and outdated components | Частично | Зависимости зафиксированы в `pnpm-lock.yaml`; обновление вручную. Нет: автоматической проверки уязвимостей (CI по решению проекта не добавляем). |
| A07 identification and authentication failures | Есть (частично) | Access JWT 15m, refresh 30d с ротацией и обнаружением переиспользования; `httpOnly`, `sameSite: strict`, `secure` в проде. Есть внутренний троттлинг очереди писем (EMAIL_RATE_PER_MINUTE/HOUR). Нет: HTTP rate limit на `/auth/login`, `/auth/register`, `/auth/password/*`; CSRF-токена для cookie-refresh (сейчас защита только за счёт `sameSite: strict` — при смене на `Lax`/`None` нужен double-submit токен). |
| A08 software and data integrity failures | Есть (частично) | Lockfile, валидация DTO, аудит административных действий. Нет: подписей/проверки целостности для внешних вызовов (интеграций, кроме SMTP, нет). |
| A09 security logging and monitoring failures | Есть (частично) | `X-Request-Id` и `requestId` в ошибках, `AuditLog` для действий админа, логирование ошибок шлюза. Нет: централизованного сбора логов, алертов и мониторинга подозрительных входов. |
| A10 server-side request forgery (SSRF) | Есть (риск минимален) | пользовательские данные не используются как URL для запросов; SMTP-настройки берутся из env. Стоит не выставлять админские настройки SMTP публично. |

## Приоритетные шаги (вне текущей задачи)

1. Заменить `origin: true` на список разрешённых origin'ов, добавить security headers (`helmet` или вручную).
2. Добавить rate limit на auth-эндпоинты; для cookie-refresh — CSRF-токен при ослаблении `sameSite`.
3. Закрыть или защитить Swagger в проде.
4. Добавить лимиты сообщений и соединений WebSocket (20 msg/s, 10 соединений на пользователя, 100 на IP); лимиты комнат и удаление аккаунта уже реализованы.
