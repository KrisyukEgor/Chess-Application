# Graph Report - Chess-Application  (2026-11-29)

## Corpus Check
- 289 files · ~387,199 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 12 file(s) not represented in the graph (top: (none) 7, .cmd 1, .css 1)

## Summary
- 2503 nodes · 6129 edges · 100 communities (74 shown, 26 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 214 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `44c2329b`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- auth.controller.ts
- apiRequest
- scripts
- auth.constants.ts
- devDependencies
- i18n/index.ts
- dependencies
- game/domain/index.ts
- IDomainEvent
- User
- Game
- @nestjs/common
- live-browser.js
- compilerOptions
- Session
- renderDesignVisual
- RegisterForm.tsx
- compilerOptions
- router.tsx
- apiRequest
- compilerOptions
- client/package.json
- session.service.ts
- FenString
- HistoryController
- token.service.ts
- Move
- chess.ts
- postgres
- 20261112120000_auth_sessions/migration.sql
- initGlobalBar
- connectSSE
- pgn-import.ts
- shared/package.json
- game.service.spec.ts
- modern-screenshot.umd.js
- el
- PrismaRoomRepository
- tasks
- IEmailOutboxRepository
- CurrentUser
- use-logout.ts
- game.aggregate.ts
- RoomService
- GameView.tsx
- captureElementToBlob
- auth.service.spec.ts
- initPageChat
- room.service.ts
- actOnAgentTarget
- game.service.ts
- PrismaGameRepository
- showToast
- scripts
- compilerOptions
- HomePage.tsx
- room.aggregate.ts
- setLiveState
- Player
- PrismaHistoryRepository
- game-ws.dto.ts
- nest-cli.json
- Room
- allowBuilds
- history-record.ts
- scheduleAcceptCleanup
- createLiveBrowserDomHelpers
- createLiveBrowserSessionState
- Uuid
- enableInlineEdit
- RedisService
- pgn.ts
- FakeRoomRepository
- GameService
- auth-acceptance.mjs
- live-browser-ignores.js
- use-game.ts
- HistoryService
- @nestjs/common
- DomainEvent
- prisma-history.repository.ts
- history.service.spec.ts
- RoomCode
- auth/domain/index.ts
- PresenceService
- HistoryQueryDto
- hasTextRows
- class-validator
- .applyMove
- .createGameBetween
- history.service.ts

## God Nodes (most connected - your core abstractions)
1. `Game` - 75 edges
2. `User` - 53 edges
3. `@nestjs/common` - 50 edges
4. `Session` - 38 edges
5. `connectSSE()` - 38 edges
6. `GameService` - 34 edges
7. `setLiveState()` - 34 edges
8. `Room` - 33 edges
9. `resumeSession()` - 33 edges
10. `showToast()` - 33 edges

## Surprising Connections (you probably didn't know these)
- `useSession()` --indirect_call--> `fetchSession()`  [INFERRED]
  apps/client/src/entities/user/model/use-session.ts → apps/client/src/entities/user/api/auth.ts
- `init()` --indirect_call--> `stopFocusOutIntoChrome()`  [INFERRED]
  .opencode/skills/impeccable/scripts/live-browser.js → .opencode/skills/impeccable/scripts/live-browser-dom.js
- `teardown()` --indirect_call--> `stopFocusOutIntoChrome()`  [INFERRED]
  .opencode/skills/impeccable/scripts/live-browser.js → .opencode/skills/impeccable/scripts/live-browser-dom.js
- `setup()` --calls--> `GameService`  [EXTRACTED]
  apps/server/src/game/application/game.service.spec.ts → apps/server/src/game/application/game.service.ts
- `GameSnapshot` --references--> `Game`  [EXTRACTED]
  apps/server/src/game/application/game.types.ts → apps/server/src/game/domain/aggregate-roots/game.aggregate.ts

## Import Cycles
- None detected.

## Communities (100 total, 26 thin omitted)

### Community 0 - "auth.controller.ts"
Cohesion: 0.07
Nodes (14): PASSWORD_REGEX, REFRESH_COOKIE_NAME, REFRESH_TTL_MS, USERNAME_REGEX, AuthController, AuthCookies, cookieOptions(), AuthPresenter (+6 more)

### Community 1 - "apiRequest"
Cohesion: 0.12
Nodes (23): fetchSession(), clearSessionCache(), sessionKey, useLogin(), useResetPassword(), ApiError, apiRequest(), parseError() (+15 more)

### Community 2 - "scripts"
Cohesion: 0.06
Nodes (41): devDependencies, eslint@^9.21.0, eslint-config-prettier@^10.0.1, @eslint/js@^9.21.0, eslint-plugin-simple-import-sort@^12.1.1, globals@^17.14.0, prettier@^3.5.2, turbo@^2.4.4 (+33 more)

### Community 3 - "auth.constants.ts"
Cohesion: 0.12
Nodes (26): ACCESS_SESSION_CACHE_MS, BCRYPT_COST, BCRYPT_PREHASH, EMAIL_BATCH_SIZE, EMAIL_MAX_ATTEMPTS, EMAIL_OUTBOX_REPOSITORY, EMAIL_POLL_INTERVAL_MS, EMAIL_RATE_PER_HOUR (+18 more)

### Community 4 - "devDependencies"
Cohesion: 0.07
Nodes (40): devDependencies, jest@^30.5.2, @nestjs/cli@^11.0.5, @nestjs/schematics@^11.0.2, nodemon@^3.1.14, prisma@^6.4.1, rimraf@^6.0.1, ts-jest@^29.4.15 (+32 more)

### Community 5 - "i18n/index.ts"
Cohesion: 0.11
Nodes (20): App(), queryClient, router, availableLocales, dictionaries, getLocale(), modules, setLocale() (+12 more)

### Community 6 - "dependencies"
Cohesion: 0.06
Nodes (35): dependencies, bcryptjs@^3.0.3, chess.js@^1.0.0-beta.9, @chess/shared@workspace:*, class-transformer@^0.5.1, cookie-parser@^1.4.7, ioredis@^6.1.0, @nestjs/common@^11.0.11 (+27 more)

### Community 7 - "game/domain/index.ts"
Cohesion: 0.19
Nodes (3): AuthModule, GameSnapshot, GamePresenter

### Community 8 - "IDomainEvent"
Cohesion: 0.14
Nodes (6): EventHandler, IEventBus, AggregateRoot, IDomainEvent, Entity, InMemoryEventBus

### Community 9 - "User"
Cohesion: 0.05
Nodes (9): IEmailTokenRepository, AuthCleanupService, CleanupUserRepository, AuthService, InMemoryUserRepository, User, IUserRepository, UserId (+1 more)

### Community 11 - "@nestjs/common"
Cohesion: 0.12
Nodes (8): EMAIL_TOKEN_REPOSITORY, UseWsAuth(), HttpAuthGuard, WsAuthGuard, PrismaService, @nestjs/common, @nestjs/jwt, socket.io

### Community 12 - "live-browser.js"
Cohesion: 0.03
Nodes (130): absolutizeUrls(), addManualContextText(), applyGlobalBarLabelState(), applyPlaceholderSizingStyles(), beginEditPin(), bindEditBadgeProxy(), bufferToBase64(), buildAnnotationsForCapture() (+122 more)

### Community 13 - "compilerOptions"
Cohesion: 0.07
Nodes (25): compilerOptions, outDir, extends, include, compilerOptions, allowSyntheticDefaultImports, baseUrl, declaration (+17 more)

### Community 14 - "Session"
Cohesion: 0.07
Nodes (3): InMemorySessionRepository, Session, PrismaSessionRepository

### Community 15 - "renderDesignVisual"
Cohesion: 0.07
Nodes (43): buildCollapsible(), buildColorModels(), buildDesignHeader(), buildListHtml(), buildRadiiModels(), buildTypographyModels(), cssSafe(), designEmptyMessage() (+35 more)

### Community 16 - "RegisterForm.tsx"
Cohesion: 0.10
Nodes (26): useForgotPassword(), ForgotPasswordForm(), ForgotPasswordValues, LoginForm(), LoginFormValues, useRegister(), RegisterForm(), RegisterFormValues (+18 more)

### Community 17 - "compilerOptions"
Cohesion: 0.09
Nodes (21): compilerOptions, allowImportingTsExtensions, baseUrl, isolatedModules, jsx, lib, module, moduleDetection (+13 more)

### Community 18 - "router.tsx"
Cohesion: 0.11
Nodes (11): RequireSession(), PrivateLayout(), PublicLayout(), useSession(), LoginPage(), errorText(), RoomDetailPage(), AuthCardProps (+3 more)

### Community 19 - "apiRequest"
Cohesion: 0.12
Nodes (22): acceptRematch(), cancelRoom(), createRoom(), getRoom(), getRoomByCode(), joinRoom(), JoinRoomResult, leaveRoom() (+14 more)

### Community 20 - "compilerOptions"
Cohesion: 0.09
Nodes (20): compilerOptions, baseUrl, outDir, paths, rootDir, extends, include, compilerOptions (+12 more)

### Community 21 - "client/package.json"
Cohesion: 0.06
Nodes (38): dependencies, chess.js@^1.4.0, @chess/shared@workspace:*, react@^19.0.0, react-dom@^19.0.0, react-hook-form@^7.92.0, react-router-dom@^7.18.5, socket.io-client@^4.8.4 (+30 more)

### Community 22 - "session.service.ts"
Cohesion: 0.09
Nodes (9): AccessPayload, AuthResult, AuthTokens, RefreshPayload, RefreshResult, RequestMeta, SessionService, TokenService (+1 more)

### Community 23 - "FenString"
Cohesion: 0.09
Nodes (5): FenString, validMove, TimeControl, TimeControlProps, ValueObject

### Community 25 - "token.service.ts"
Cohesion: 0.11
Nodes (14): IMailer, ConsoleMailer, createMailer(), SmtpMailer, MailConfig, bootstrap(), appConfig, AppConfig (+6 more)

### Community 27 - "chess.ts"
Cohesion: 0.11
Nodes (25): ChessMoveDto, Color, CreateRoomDto, DrawReason, GameErrorDto, GameStateDto, GameStatus, JoinRoomDto (+17 more)

### Community 28 - "postgres"
Cohesion: 0.09
Nodes (26): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, interval, retries, test, timeout, container_name (+18 more)

### Community 29 - "20261112120000_auth_sessions/migration.sql"
Cohesion: 0.15
Nodes (18): "games", "rooms", rooms_game_id_key, "users", users_email_key, users_username_key, "email_outbox", email_outbox_next_attempt_at_idx (+10 more)

### Community 30 - "initGlobalBar"
Cohesion: 0.09
Nodes (36): agentStatusText(), barPaletteForTheme(), brandMarkSvg(), buildParamsPanel(), cursorForInsertAxis(), detectPageTheme(), ensureAgentPollTooltip(), fetchAgentPollingStatus() (+28 more)

### Community 31 - "connectSSE"
Cohesion: 0.06
Nodes (87): applyParamDefaults(), applyParamValue(), applyPlaceholderDimensions(), applySavedParamValues(), applySavedSessionMeta(), clampVariantIndex(), clearHandled(), closedClipPath() (+79 more)

### Community 32 - "pgn-import.ts"
Cohesion: 0.23
Nodes (12): parseClock(), parseDate(), parseGame(), parsePgn(), parseTags(), parseWinner(), PgnImportError, PgnImportIssue (+4 more)

### Community 33 - "shared/package.json"
Cohesion: 0.15
Nodes (14): devDependencies, rimraf@^6.0.1, typescript@^5.8.2, rimraf, typescript, main, name, private (+6 more)

### Community 34 - "game.service.spec.ts"
Cohesion: 0.09
Nodes (9): agedGame(), FakeEventBus, FakeGameRepository, setup(), started(), timeControl(), apply(), fenAfter() (+1 more)

### Community 35 - "modern-screenshot.umd.js"
Cohesion: 0.09
Nodes (53): ae(), be(), bt(), Ce(), Ct(), de(), dt(), _e() (+45 more)

### Community 36 - "el"
Cohesion: 0.08
Nodes (52): actionLabel(), applyConfigureBarChrome(), bindConfigureCountPillTooltip(), bindConfigureInlineControlHover(), bindConfigureModifierPillHover(), buildConfigureActionControl(), buildConfigureCountControl(), buildConfigureRow() (+44 more)

### Community 38 - "tasks"
Cohesion: 0.12
Nodes (16): dependsOn, outputs, cache, cache, persistent, dependsOn, $schema, tasks (+8 more)

### Community 39 - "IEmailOutboxRepository"
Cohesion: 0.07
Nodes (9): EmailMessage, EmailOutboxRecord, IEmailOutboxRepository, EmailQueueService, InMemoryEmailOutbox, RecordingMailer, StoredEmail, RecordingEmailQueue (+1 more)

### Community 40 - "CurrentUser"
Cohesion: 0.15
Nodes (5): CurrentUser, MoveTiming, GameIdDto, GameGateway, setup()

### Community 41 - "use-logout.ts"
Cohesion: 0.38
Nodes (6): logout(), logoutAll(), useLogout(), useLogoutAll(), LogoutAllButton(), LogoutButton()

### Community 42 - "game.aggregate.ts"
Cohesion: 0.11
Nodes (4): DrawOffer, GameProps, TakebackRequest, PlayerProps

### Community 43 - "RoomService"
Cohesion: 0.05
Nodes (14): GameModule, GAME_CLIENT, ROOM_REPOSITORY, GameClientGameOptions, IGameClient, StartGameResult, RoomService, MonolithGameClient (+6 more)

### Community 44 - "GameView.tsx"
Cohesion: 0.17
Nodes (16): formatClock(), isLegalMove(), kingSquare(), legalTargets(), parseBoard(), PIECE_GLYPH, pieceAt(), remainingMs() (+8 more)

### Community 45 - "captureElementToBlob"
Cohesion: 0.09
Nodes (26): averageRgb01(), captureAndEmit(), captureChromeNodes(), captureElementFromRenderedAncestor(), captureElementToBlob(), checkpointPayload(), compileShader(), cssColorToRgb01() (+18 more)

### Community 46 - "auth.service.spec.ts"
Cohesion: 0.13
Nodes (8): EmailTokenKind, EmailTokenRecord, FakeJwtService, InMemoryEmailTokenRepository, makeUser(), prehash(), PrismaEmailTokenRepository, bcryptjs

### Community 47 - "initPageChat"
Cohesion: 0.08
Nodes (56): agentHasWorkInFlight(), armPageChatForTyping(), attachSteerFocusDebug(), attachSteerFocusGuard(), buildSteerProcessingDots(), buildSteerQueueHint(), clearSteerAwaitTimer(), clearSteerFocusRecoverTimer() (+48 more)

### Community 49 - "actOnAgentTarget"
Cohesion: 0.26
Nodes (18): actOnAgentTarget(), agentTargetBusyReason(), agentTargetOverlayGone(), agentTargetTaken(), claimAgentTarget(), claimAndActOnAgentTarget(), declineAgentTargetBusy(), declineAgentTargetUnresolvable() (+10 more)

### Community 50 - "game.service.ts"
Cohesion: 0.33
Nodes (5): GAME_REPOSITORY, MOVE_LOCK_TTL_MS, PresenceRecord, EVENT_BUS, REDIS_SERVICE

### Community 53 - "showToast"
Cohesion: 0.11
Nodes (38): abandonForeignSession(), abandonSupersededGo(), clearStoredManualApplyState(), copyToClipboard(), discardOrphanedSession(), dismissToast(), fetchPendingCount(), handleManualEditActivity() (+30 more)

### Community 54 - "scripts"
Cohesion: 0.17
Nodes (12): scripts, build, check:auth, clean, dev, prisma:deploy, prisma:generate, prisma:migrate (+4 more)

### Community 55 - "compilerOptions"
Cohesion: 0.18
Nodes (10): compilerOptions, allowSyntheticDefaultImports, composite, module, moduleResolution, noEmit, skipLibCheck, strict (+2 more)

### Community 56 - "HomePage.tsx"
Cohesion: 0.17
Nodes (6): fetchSessions(), revokeSession(), sessionsKey, useRevokeSession(), useSessions(), SessionsPanel()

### Community 57 - "room.aggregate.ts"
Cohesion: 0.14
Nodes (9): RoomCreationOptions, RoomProps, MAX_INCREMENT_SECONDS, MAX_OBSERVERS, MAX_TIME_CONTROL_MINUTES, MIN_TIME_CONTROL_MINUTES, ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH (+1 more)

### Community 58 - "setLiveState"
Cohesion: 0.10
Nodes (65): abortSvelteComponentInjection(), applyEditing(), applyLiveBarPreference(), beginNewLiveConfiguration(), cancelEditing(), cancelEditingToPicking(), cancelInsertConfigure(), cleanup() (+57 more)

### Community 61 - "game-ws.dto.ts"
Cohesion: 0.12
Nodes (7): ABANDONMENT_MS, AUTO_ABORT_MS, MAX_RTT_COMPENSATION_MS, PROMOTION_PIECES, UCI_PATTERN, ChessMoveInputDto, MakeMoveDto

### Community 62 - "nest-cli.json"
Cohesion: 0.22
Nodes (8): collection, compilerOptions, deleteOutDir, plugins, tsConfigPath, entryFile, $schema, sourceRoot

### Community 64 - "allowBuilds"
Cohesion: 0.22
Nodes (8): allowBuilds, esbuild, @parcel/watcher, prisma, @prisma/client, @prisma/engines, @scarf/scarf, packages

### Community 65 - "history-record.ts"
Cohesion: 0.20
Nodes (3): HistoryRecord, IHistoryRepository, classifyCategory()

### Community 66 - "scheduleAcceptCleanup"
Cohesion: 0.11
Nodes (29): acceptedDomAlreadyClean(), applyOriginalAttrsToSvelteAnchor(), clearHandledWrapperReloadStamp(), commitAcceptedSvelteComponentToDom(), commitAcceptedVariantToDom(), componentModuleCandidates(), cyclingCounterText(), cyclingShownVariant() (+21 more)

### Community 67 - "createLiveBrowserDomHelpers"
Cohesion: 0.16
Nodes (15): createLiveBrowserDomHelpers(), activeElementDeep(), cloneWithoutChrome(), copyTextViaSelection(), cssId(), liveUiRoot(), makeFrozenAnchor(), raiseHitModal() (+7 more)

### Community 68 - "createLiveBrowserSessionState"
Cohesion: 0.19
Nodes (17): createLiveBrowserSessionState(), clearHandled(), clearScrollY(), clearSession(), isHandled(), loadSession(), markHandled(), nextCheckpointRevision() (+9 more)

### Community 74 - "Uuid"
Cohesion: 0.15
Nodes (4): IGameRepository, GameId, RoomId, Uuid

### Community 75 - "enableInlineEdit"
Cohesion: 0.22
Nodes (10): collectEditableTextRows(), visit(), own(), pickable(), stopFocusOutIntoChrome(), enableInlineEdit(), layoutFlowChildren(), onInlineInput() (+2 more)

### Community 77 - "pgn.ts"
Cohesion: 0.21
Nodes (8): perft(), escapeTag(), formatClock(), PgnNames, resultTag(), TERMINATION, toPgn(), wrapMovetext()

### Community 78 - "FakeRoomRepository"
Cohesion: 0.15
Nodes (4): FakeEventBus, FakeGameClient, FakeRoomRepository, setup()

### Community 81 - "auth-acceptance.mjs"
Cohesion: 0.22
Nodes (7): cookieFrom(), json(), main(), prisma, request(), suffix, waitForVerificationToken()

### Community 82 - "live-browser-ignores.js"
Cohesion: 0.52
Nodes (6): globToRegex(), matchesScope(), normalizeIgnoreRule(), normalizeIgnoreValue(), pageCandidates(), resolveDetectIgnores()

### Community 83 - "use-game.ts"
Cohesion: 0.21
Nodes (7): createGameSocket(), gameKey(), useGame(), AlertProps, FieldProps, react, socket.io-client

### Community 84 - "HistoryService"
Cohesion: 0.15
Nodes (5): HistoryService, gameResult(), HistoryFilters, viewerColor(), IUserClient

### Community 85 - "@nestjs/common"
Cohesion: 0.10
Nodes (7): @nestjs/schedule@^6.1.3, AppController, AppModule, AppService, HistoryModule, SharedModule, @nestjs/schedule

### Community 87 - "DomainEvent"
Cohesion: 0.21
Nodes (6): GameFinishedEvent, PlayerJoinedRoomEvent, PlayerLeftRoomEvent, RoomCreatedEvent, RoomGameStartedEvent, DomainEvent

### Community 88 - "prisma-history.repository.ts"
Cohesion: 0.17
Nodes (4): @prisma/client@^6.4.1, MonolithUserClient, GameRow, @prisma/client

### Community 91 - "auth/domain/index.ts"
Cohesion: 0.25
Nodes (3): SessionProps, UserProps, UserRole

### Community 95 - "class-validator"
Cohesion: 0.22
Nodes (5): class-validator@^0.15.1, @nestjs/swagger@^12.0.5, ImportPgnDto, class-validator, @nestjs/swagger

### Community 97 - ".createGameBetween"
Cohesion: 0.50
Nodes (3): GameCreationOptions, startedGame(), started()

### Community 98 - "history.service.ts"
Cohesion: 0.46
Nodes (3): HISTORY_REPOSITORY, USER_CLIENT, HistoryPage

## Knowledge Gaps
- **26 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@nestjs/common` connect `@nestjs/common` to `auth.controller.ts`, `auth.constants.ts`, `devDependencies`, `dependencies`, `game/domain/index.ts`, `IDomainEvent`, `User`, `token.service.ts`, `game.service.spec.ts`, `IEmailOutboxRepository`, `RoomService`, `auth.service.spec.ts`, `room.service.ts`, `game.service.ts`, `history.controller.ts`, `@nestjs/common`, `prisma-history.repository.ts`, `history.service.spec.ts`, `history.service.ts`?**
  _High betweenness centrality (0.135) - this node is a cross-community bridge._
- **Should `auth.controller.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07393483709273183 - nodes in this community are weakly interconnected._
- **Why does `react` connect `use-game.ts` to `i18n/index.ts`, `GameView.tsx`, `RegisterForm.tsx`, `router.tsx`, `client/package.json`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._
- **Should `apiRequest` be split into smaller, more focused modules?**
  _Cohesion score 0.11806543385490754 - nodes in this community are weakly interconnected._
- **Why does `Session` connect `Session` to `auth.controller.ts`, `auth.constants.ts`, `@nestjs/common`, `auth.service.spec.ts`, `session.service.ts`, `auth/domain/index.ts`?**
  _High betweenness centrality (0.020) - this node is a cross-community bridge._
- **Should `scripts` be split into smaller, more focused modules?**
  _Cohesion score 0.06312292358803986 - nodes in this community are weakly interconnected._
- **Should `auth.constants.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.12121212121212122 - nodes in this community are weakly interconnected._