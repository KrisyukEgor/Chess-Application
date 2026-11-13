# Changes

## 2026-11-13

### Почта: SMTP и тесты

- `apps/server/src/shared/config/env.config.ts`: в `mail` добавлен блок `smtp` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`).
- `apps/server/src/auth/infrastructure/smtp.mailer.ts`: `SmtpMailer` на `nodemailer` — `from`, `to`, `subject`, `body` → `text`, `auth` только при заданном логине.
- `apps/server/src/auth/infrastructure/mailer.factory.ts`: `createMailer` выбирает `SmtpMailer`, если задан `SMTP_HOST`, иначе `ConsoleMailer`.
- `apps/server/src/auth/auth.module.ts`: `MAILER` теперь через `useFactory: createMailer`, а не `useClass: ConsoleMailer`.
- `apps/server/src/auth/application/email-queue.service.ts`: `processDue()` стал публичным (тик воркера вызывается из теста).
- `apps/server/.env.example`: добавлены `SMTP_*`.
- Jest: `apps/server/jest.config.js` (ts-jest, `@/` → `src/`), скрипт `test`, devDeps `jest` / `ts-jest` / `@types/jest`, dependency `nodemailer` и `@types/nodemailer`.
- `apps/server/tsconfig.json`: `exclude` для `src/**/*.spec.ts`, чтобы тесты не попадали в `dist`.
- Тесты (классическая школа: реальные объекты, подменяются только внешние границы):
  - `src/auth/application/email-queue.service.spec.ts` — 6 тестов на отправку, повторы и лимиты; вместо Postgres — `InMemoryEmailOutbox` (fake), вместо SMTP — `RecordingMailer` (fake).
  - `src/auth/infrastructure/smtp.mailer.spec.ts` — 3 теста; `jest.mock('nodemailer')` (единственная mock-замена).
  - `src/auth/application/email.templates.spec.ts` — 4 теста на тексты и ссылки, без подмен.

### Репозиторий

- `.gitignore`: `*.tsbuildinfo` игнорируется; из индекса убраны четыре `tsconfig.tsbuildinfo` (клиент, сервер ×2, shared).
- `pnpm-workspace.yaml`: заглушка pnpm `'@parcel/watcher': set this to true or false` заменена на `false`.

### Клиент, `entities/user`

- `api/session.ts` → `api/auth.ts` (текущий вход: `fetchSession`, `logout`, `logoutAll`); в `api/sessions.ts` остались только `fetchSessions` и `revokeSession`. Публичный API слайса (`@/entities/user`) не изменился.
