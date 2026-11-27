# Graph Report - Chess-Application  (2026-11-27)

## Corpus Check
- 217 files · ~93,047 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 10 file(s) not represented in the graph (top: (none) 6, .css 1, .example 1)

## Summary
- 1345 nodes · 3054 edges · 77 communities (49 shown, 28 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 140 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `57314782`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- auth.controller.ts
- apiRequest
- scripts
- auth.constants.ts
- devDependencies
- router.tsx
- dependencies
- game.service.ts
- IDomainEvent
- User
- Game
- game.aggregate.ts
- auth.service.ts
- compilerOptions
- Session
- main.tsx
- RegisterForm.tsx
- compilerOptions
- app.module.ts
- TokenService
- compilerOptions
- client/package.json
- i18n/index.ts
- @nestjs/common
- WsAuthGuard
- token.service.ts
- Room
- room.aggregate.ts
- postgres
- 20261112120000_auth_sessions/migration.sql
- SessionService
- ISessionRepository
- shared/domain/index.ts
- shared/package.json
- IUserRepository
- IEmailOutboxRepository
- CleanupUserRepository
- RoomId
- tasks
- email-queue.service.spec.ts
- RoomController
- HomePage.tsx
- AuthService
- room.service.ts
- chess.ts
- main.ts
- auth.service.spec.ts
- GameId
- auth-acceptance.mjs
- Player
- Move
- ws-auth.guard.ts
- server/package.json
- scripts
- compilerOptions
- UserId
- PrismaSessionRepository
- TimeControl
- room.controller.ts
- @nestjs/platform-socket.io
- nest-cli.json
- PrismaEmailOutboxRepository
- allowBuilds
- SessionsPanel.tsx
- passport@^0.7.0
- @prisma/client
- jest@^30.5.2
- ts-node@^10.9.2
- @types/nodemailer@^8.0.2
- @types/passport-jwt@^4.0.1

## God Nodes (most connected - your core abstractions)
1. `Game` - 85 edges
2. `User` - 53 edges
3. `@nestjs/common` - 41 edges
4. `Session` - 38 edges
5. `GameService` - 35 edges
6. `Room` - 34 edges
7. `Move` - 29 edges
8. `UserId` - 26 edges
9. `GameId` - 26 edges
10. `SessionService` - 25 edges

## Surprising Connections (you probably didn't know these)
- `useSession()` --indirect_call--> `fetchSession()`  [INFERRED]
  apps/client/src/entities/user/model/use-session.ts → apps/client/src/entities/user/api/auth.ts
- `ThemeToggle()` --indirect_call--> `getInitialTheme()`  [INFERRED]
  apps/client/src/shared/ui/ThemeToggle.tsx → apps/client/src/shared/lib/theme.ts
- `logout()` --calls--> `apiRequest()`  [EXTRACTED]
  apps/client/src/entities/user/api/auth.ts → apps/client/src/shared/api/http.ts
- `useLogout()` --indirect_call--> `logout()`  [INFERRED]
  apps/client/src/features/logout/model/use-logout.ts → apps/client/src/entities/user/api/auth.ts
- `logoutAll()` --calls--> `apiRequest()`  [EXTRACTED]
  apps/client/src/entities/user/api/auth.ts → apps/client/src/shared/api/http.ts

## Import Cycles
- None detected.

## Communities (77 total, 28 thin omitted)

### Community 0 - "auth.controller.ts"
Cohesion: 0.06
Nodes (17): PASSWORD_REGEX, REFRESH_COOKIE_NAME, REFRESH_TTL_MS, USERNAME_REGEX, AuthController, AuthCookies, cookieOptions(), AuthPresenter (+9 more)

### Community 1 - "apiRequest"
Cohesion: 0.10
Nodes (26): fetchSession(), sessionKey, useForgotPassword(), useLogin(), useVerifyEmail(), ApiError, apiRequest(), parseError() (+18 more)

### Community 2 - "scripts"
Cohesion: 0.06
Nodes (41): devDependencies, eslint@^9.21.0, eslint-config-prettier@^10.0.1, @eslint/js@^9.21.0, eslint-plugin-simple-import-sort@^12.1.1, globals@^17.14.0, prettier@^3.5.2, turbo@^2.4.4 (+33 more)

### Community 3 - "auth.constants.ts"
Cohesion: 0.18
Nodes (17): ACCESS_SESSION_CACHE_MS, EMAIL_BATCH_SIZE, EMAIL_MAX_ATTEMPTS, EMAIL_OUTBOX_REPOSITORY, EMAIL_POLL_INTERVAL_MS, EMAIL_RATE_PER_HOUR, EMAIL_RATE_PER_MINUTE, EMAIL_RATE_POSTPONE_MS (+9 more)

### Community 4 - "devDependencies"
Cohesion: 0.07
Nodes (27): devDependencies, @nestjs/cli@^11.0.5, @nestjs/schematics@^11.0.2, nodemon@^3.1.14, prisma@^6.4.1, rimraf@^6.0.1, ts-jest@^29.4.15, tsc-alias@^1.9.7 (+19 more)

### Community 5 - "router.tsx"
Cohesion: 0.13
Nodes (15): RequireSession(), PrivateLayout(), PublicLayout(), useSession(), ForgotPasswordPage(), LoginPage(), PrivacyPage(), RegisterPage() (+7 more)

### Community 6 - "dependencies"
Cohesion: 0.08
Nodes (26): dependencies, @chess/shared@workspace:*, class-transformer@^0.5.1, class-validator@^0.15.1, cookie-parser@^1.4.7, @nestjs/common@^11.0.11, @nestjs/config@^12.0.1, @nestjs/core@^11.0.11 (+18 more)

### Community 7 - "game.service.ts"
Cohesion: 0.18
Nodes (5): GAME_REPOSITORY, GameSnapshot, MoveTiming, GamePresenter, socket.io

### Community 8 - "IDomainEvent"
Cohesion: 0.11
Nodes (7): FakeEventBus, EventHandler, IEventBus, AggregateRoot, IDomainEvent, Entity, InMemoryEventBus

### Community 9 - "User"
Cohesion: 0.11
Nodes (3): InMemoryUserRepository, User, PrismaUserRepository

### Community 10 - "Game"
Cohesion: 0.05
Nodes (8): GameService, Game, GameFinishedEvent, ChessMoveInputDto, GameIdDto, MakeMoveDto, GameGateway, setup()

### Community 11 - "game.aggregate.ts"
Cohesion: 0.12
Nodes (9): DrawOffer, TakebackRequest, AUTO_ABORT_MS, MAX_RTT_COMPENSATION_MS, PROMOTION_PIECES, UCI_PATTERN, PlayerProps, MoveMadeEvent (+1 more)

### Community 12 - "auth.service.ts"
Cohesion: 0.29
Nodes (9): BCRYPT_COST, BCRYPT_PREHASH, RESET_TOKEN_TTL_MS, VERIFY_TOKEN_TTL_MS, EmailContent, emailTakenEmail(), passwordChangedEmail(), passwordResetEmail() (+1 more)

### Community 13 - "compilerOptions"
Cohesion: 0.07
Nodes (25): compilerOptions, outDir, extends, include, compilerOptions, allowSyntheticDefaultImports, baseUrl, declaration (+17 more)

### Community 15 - "main.tsx"
Cohesion: 0.10
Nodes (18): dependencies, react@^19.0.0, react-dom@^19.0.0, react-hook-form@^7.92.0, react-router-dom@^7.18.5, @tanstack/react-query@^5.107.1, App(), queryClient (+10 more)

### Community 16 - "RegisterForm.tsx"
Cohesion: 0.21
Nodes (17): ForgotPasswordForm(), ForgotPasswordValues, LoginForm(), LoginFormValues, useRegister(), RegisterForm(), RegisterFormValues, useResetPassword() (+9 more)

### Community 17 - "compilerOptions"
Cohesion: 0.09
Nodes (21): compilerOptions, allowImportingTsExtensions, baseUrl, isolatedModules, jsx, lib, module, moduleDetection (+13 more)

### Community 18 - "app.module.ts"
Cohesion: 0.11
Nodes (8): AppController, AppModule, AppService, AuthModule, GameModule, RoomModule, appConfig, SharedModule

### Community 20 - "compilerOptions"
Cohesion: 0.09
Nodes (20): compilerOptions, baseUrl, outDir, paths, rootDir, extends, include, compilerOptions (+12 more)

### Community 21 - "client/package.json"
Cohesion: 0.09
Nodes (27): @chess/shared@workspace:*, devDependencies, rimraf@^6.0.1, @types/node@^22.13.10, @types/react@^19.0.10, @types/react-dom@^19.0.4, typescript@^5.8.2, vite@^6.2.0 (+19 more)

### Community 22 - "i18n/index.ts"
Cohesion: 0.16
Nodes (11): VerifyEmailStatus(), ConfirmEmailPage(), availableLocales, dictionaries, getLocale(), modules, ru, setLocale() (+3 more)

### Community 25 - "token.service.ts"
Cohesion: 0.19
Nodes (7): IMailer, ConsoleMailer, createMailer(), SmtpMailer, MailConfig, AppConfig, @nestjs/config

### Community 26 - "Room"
Cohesion: 0.14
Nodes (4): RoomService, Room, RoomCreatedEvent, IRoomRepository

### Community 27 - "room.aggregate.ts"
Cohesion: 0.15
Nodes (4): PlayerJoinedRoomEvent, PlayerLeftRoomEvent, RoomGameStartedEvent, DomainEvent

### Community 28 - "postgres"
Cohesion: 0.11
Nodes (18): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, interval, retries, test, timeout, container_name (+10 more)

### Community 29 - "20261112120000_auth_sessions/migration.sql"
Cohesion: 0.18
Nodes (16): "games", "rooms", rooms_game_id_key, "users", users_email_key, users_username_key, "email_outbox", email_outbox_next_attempt_at_idx (+8 more)

### Community 30 - "SessionService"
Cohesion: 0.18
Nodes (6): AuthResult, AuthTokens, RefreshPayload, RefreshResult, RequestMeta, SessionService

### Community 32 - "shared/domain/index.ts"
Cohesion: 0.16
Nodes (3): TimeControlProps, Uuid, ValueObject

### Community 33 - "shared/package.json"
Cohesion: 0.15
Nodes (14): devDependencies, rimraf@^6.0.1, typescript@^5.8.2, rimraf, typescript, main, name, private (+6 more)

### Community 34 - "IUserRepository"
Cohesion: 0.25
Nodes (3): UNVERIFIED_USER_TTL_MS, AuthCleanupService, IUserRepository

### Community 38 - "tasks"
Cohesion: 0.12
Nodes (16): dependsOn, outputs, cache, cache, persistent, dependsOn, $schema, tasks (+8 more)

### Community 39 - "email-queue.service.spec.ts"
Cohesion: 0.15
Nodes (6): EmailMessage, EmailOutboxRecord, InMemoryEmailOutbox, RecordingMailer, StoredEmail, RecordingEmailQueue

### Community 41 - "HomePage.tsx"
Cohesion: 0.27
Nodes (8): logout(), logoutAll(), clearSessionCache(), useLogout(), useLogoutAll(), LogoutAllButton(), LogoutButton(), HomePage()

### Community 43 - "room.service.ts"
Cohesion: 0.19
Nodes (6): GAME_CLIENT, ROOM_REPOSITORY, IGameClient, StartGameResult, MonolithGameClient, EVENT_BUS

### Community 44 - "chess.ts"
Cohesion: 0.13
Nodes (14): ChessMoveDto, Color, DrawReason, GameErrorDto, GameStateDto, GameStatus, MoveDto, Piece (+6 more)

### Community 45 - "main.ts"
Cohesion: 0.23
Nodes (5): bootstrap(), assertRequiredEnv(), AllExceptionsFilter, DEFAULT_CODES, SocketAdapter

### Community 46 - "auth.service.spec.ts"
Cohesion: 0.14
Nodes (7): EmailTokenKind, EmailTokenRecord, FakeJwtService, InMemoryEmailTokenRepository, makeUser(), prehash(), PrismaEmailTokenRepository

### Community 48 - "GameId"
Cohesion: 0.16
Nodes (11): agedGame(), FakeGameRepository, setup(), staleGame(), started(), GameCreationOptions, started(), IGameRepository (+3 more)

### Community 49 - "auth-acceptance.mjs"
Cohesion: 0.22
Nodes (7): cookieFrom(), json(), main(), prisma, request(), suffix, waitForVerificationToken()

### Community 51 - "Move"
Cohesion: 0.09
Nodes (8): GameProps, MoveOutcome, apply(), fenAfter(), move(), FenString, Move, playE4()

### Community 53 - "server/package.json"
Cohesion: 0.12
Nodes (15): bcryptjs@^3.0.3, chess.js@^1.0.0-beta.9, @nestjs/jwt@^12.0.3, @nestjs/swagger@^12.0.5, nodemailer@^10.5.0, @types/jest@^30.0.0, name, private (+7 more)

### Community 54 - "scripts"
Cohesion: 0.17
Nodes (12): scripts, build, check:auth, clean, dev, prisma:deploy, prisma:generate, prisma:migrate (+4 more)

### Community 55 - "compilerOptions"
Cohesion: 0.18
Nodes (10): compilerOptions, allowSyntheticDefaultImports, composite, module, moduleResolution, noEmit, skipLibCheck, strict (+2 more)

### Community 57 - "UserId"
Cohesion: 0.21
Nodes (4): UserProps, UserRole, UserId, RoomProps

### Community 59 - "TimeControl"
Cohesion: 0.16
Nodes (3): timeControl(), TimeControl, PrismaGameRepository

### Community 60 - "room.controller.ts"
Cohesion: 0.31
Nodes (3): CreateRoomDto, JoinRoomDto, RoomPresenter

### Community 62 - "nest-cli.json"
Cohesion: 0.22
Nodes (8): collection, compilerOptions, deleteOutDir, plugins, tsConfigPath, entryFile, $schema, sourceRoot

### Community 64 - "allowBuilds"
Cohesion: 0.22
Nodes (8): allowBuilds, esbuild, @parcel/watcher, prisma, @prisma/client, @prisma/engines, @scarf/scarf, packages

### Community 65 - "SessionsPanel.tsx"
Cohesion: 0.46
Nodes (6): fetchSessions(), revokeSession(), sessionsKey, useRevokeSession(), useSessions(), SessionsPanel()

## Knowledge Gaps
- **28 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@nestjs/common` connect `@nestjs/common` to `auth.controller.ts`, `auth.constants.ts`, `dependencies`, `game.service.ts`, `IDomainEvent`, `game.aggregate.ts`, `auth.service.ts`, `app.module.ts`, `WsAuthGuard`, `token.service.ts`, `IUserRepository`, `email-queue.service.spec.ts`, `room.service.ts`, `main.ts`, `auth.service.spec.ts`, `GameId`, `ws-auth.guard.ts`, `server/package.json`, `room.controller.ts`?**
  _High betweenness centrality (0.141) - this node is a cross-community bridge._
- **Should `auth.controller.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06331976481230213 - nodes in this community are weakly interconnected._
- **Why does `Game` connect `Game` to `game.service.ts`, `IDomainEvent`, `game.aggregate.ts`, `GameId`, `Player`, `Move`, `TimeControl`?**
  _High betweenness centrality (0.051) - this node is a cross-community bridge._
- **Should `apiRequest` be split into smaller, more focused modules?**
  _Cohesion score 0.1014799154334038 - nodes in this community are weakly interconnected._
- **Why does `User` connect `User` to `auth.controller.ts`, `IUserRepository`, `auth.constants.ts`, `CleanupUserRepository`, `IDomainEvent`, `AuthService`, `auth.service.ts`, `auth.service.spec.ts`, `auth-acceptance.mjs`, `@nestjs/common`, `.resetPassword`, `token.service.ts`, `SessionService`, `UserId`?**
  _High betweenness centrality (0.041) - this node is a cross-community bridge._
- **Should `scripts` be split into smaller, more focused modules?**
  _Cohesion score 0.06312292358803986 - nodes in this community are weakly interconnected._
- **Should `devDependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.07407407407407407 - nodes in this community are weakly interconnected._