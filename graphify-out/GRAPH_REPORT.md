# Graph Report - Chess-Application  (2026-11-27)

## Corpus Check
- 231 files · ~340,022 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 12 file(s) not represented in the graph (top: (none) 7, .cmd 1, .css 1)

## Summary
- 2176 nodes · 5396 edges · 87 communities (68 shown, 19 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 171 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `03668ebb`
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
- game.gateway.ts
- IDomainEvent
- User
- Game
- game.aggregate.ts
- live-browser.js
- compilerOptions
- Session
- main.tsx
- RegisterForm.tsx
- compilerOptions
- @nestjs/common
- resumeSession
- compilerOptions
- client/package.json
- i18n/index.ts
- shared.module.ts
- auth.controller.ts
- token.service.ts
- RoomService
- room.events.ts
- postgres
- 20261112120000_auth_sessions/migration.sql
- SessionService
- showToast
- TimeControl
- shared/package.json
- IUserRepository
- modern-screenshot.umd.js
- el
- RoomId
- tasks
- IEmailOutboxRepository
- GameGateway
- HomePage.tsx
- AuthService
- game/domain/index.ts
- chess.ts
- main.ts
- auth.service.spec.ts
- initPageChat
- game.service.ts
- auth-acceptance.mjs
- Player
- FenString
- connectSSE
- actOnAgentTarget
- scripts
- compilerOptions
- renderDesignVisual
- room.aggregate.ts
- applyEditing
- GameId
- room.service.ts
- initGlobalBar
- nest-cli.json
- Room
- allowBuilds
- SessionsPanel.tsx
- GameService
- createLiveBrowserDomHelpers
- createLiveBrowserSessionState
- onAnnotDown
- scheduleAcceptCleanup
- room.module.ts
- Move
- MakeMoveDto
- game.module.ts
- FakeEventBus
- live-browser-ignores.js
- TimeControlInputDto
- @types/node@^22.13.10

## God Nodes (most connected - your core abstractions)
1. `Game` - 53 edges
2. `User` - 53 edges
3. `@nestjs/common` - 42 edges
4. `connectSSE()` - 38 edges
5. `Session` - 38 edges
6. `setLiveState()` - 34 edges
7. `Room` - 34 edges
8. `showToast()` - 33 edges
9. `resumeSession()` - 33 edges
10. `initGlobalBar()` - 30 edges

## Surprising Connections (you probably didn't know these)
- `enableInlineEdit()` --indirect_call--> `own()`  [INFERRED]
  .opencode/skills/impeccable/scripts/live-browser.js → .opencode/skills/impeccable/scripts/live-browser-dom.js
- `removalOriginalText()` --indirect_call--> `own()`  [INFERRED]
  .opencode/skills/impeccable/scripts/live-browser.js → .opencode/skills/impeccable/scripts/live-browser-dom.js
- `layoutFlowChildren()` --indirect_call--> `pickable()`  [INFERRED]
  .opencode/skills/impeccable/scripts/live-browser.js → .opencode/skills/impeccable/scripts/live-browser-dom.js
- `init()` --indirect_call--> `stopFocusOutIntoChrome()`  [INFERRED]
  .opencode/skills/impeccable/scripts/live-browser.js → .opencode/skills/impeccable/scripts/live-browser-dom.js
- `teardown()` --indirect_call--> `stopFocusOutIntoChrome()`  [INFERRED]
  .opencode/skills/impeccable/scripts/live-browser.js → .opencode/skills/impeccable/scripts/live-browser-dom.js

## Import Cycles
- None detected.

## Communities (87 total, 19 thin omitted)

### Community 0 - "auth.controller.ts"
Cohesion: 0.07
Nodes (14): PASSWORD_REGEX, USERNAME_REGEX, AuthController, AuthCookies, cookieOptions(), AuthPresenter, UseAuth(), ForgotPasswordDto (+6 more)

### Community 1 - "apiRequest"
Cohesion: 0.12
Nodes (22): fetchSession(), sessionKey, useLogin(), useRegister(), ApiError, apiRequest(), parseError(), refreshSession() (+14 more)

### Community 2 - "scripts"
Cohesion: 0.06
Nodes (41): devDependencies, eslint@^9.21.0, eslint-config-prettier@^10.0.1, @eslint/js@^9.21.0, eslint-plugin-simple-import-sort@^12.1.1, globals@^17.14.0, prettier@^3.5.2, turbo@^2.4.4 (+33 more)

### Community 3 - "auth.constants.ts"
Cohesion: 0.11
Nodes (28): ACCESS_SESSION_CACHE_MS, BCRYPT_COST, BCRYPT_PREHASH, EMAIL_BATCH_SIZE, EMAIL_MAX_ATTEMPTS, EMAIL_OUTBOX_REPOSITORY, EMAIL_POLL_INTERVAL_MS, EMAIL_RATE_PER_HOUR (+20 more)

### Community 4 - "devDependencies"
Cohesion: 0.07
Nodes (38): devDependencies, jest@^30.5.2, @nestjs/cli@^11.0.5, @nestjs/schematics@^11.0.2, nodemon@^3.1.14, prisma@^6.4.1, rimraf@^6.0.1, ts-jest@^29.4.15 (+30 more)

### Community 5 - "router.tsx"
Cohesion: 0.12
Nodes (14): RequireSession(), PrivateLayout(), PublicLayout(), useSession(), ConfirmEmailPage(), ForgotPasswordPage(), LoginPage(), PrivacyPage() (+6 more)

### Community 6 - "dependencies"
Cohesion: 0.10
Nodes (20): dependencies, @chess/shared@workspace:*, @nestjs/common@^11.0.11, @nestjs/config@^12.0.1, @nestjs/jwt@^12.0.3, @nestjs/passport@^12.0.0, @nestjs/platform-express@^11.0.11, @nestjs/websockets@^11.0.11 (+12 more)

### Community 8 - "IDomainEvent"
Cohesion: 0.14
Nodes (6): EventHandler, IEventBus, AggregateRoot, IDomainEvent, Entity, InMemoryEventBus

### Community 9 - "User"
Cohesion: 0.09
Nodes (6): InMemoryUserRepository, User, UserProps, UserRole, UserId, PrismaUserRepository

### Community 11 - "game.aggregate.ts"
Cohesion: 0.09
Nodes (15): class-transformer@^0.5.1, class-validator@^0.15.1, DrawOffer, TakebackRequest, AUTO_ABORT_MS, MAX_RTT_COMPENSATION_MS, PROMOTION_PIECES, UCI_PATTERN (+7 more)

### Community 12 - "live-browser.js"
Cohesion: 0.04
Nodes (99): absolutizeUrls(), applyOriginalAttrsToSvelteAnchor(), applyPlaceholderSizingStyles(), averageRgb01(), bindEditBadgeProxy(), bufferToBase64(), buildPlaceholderResizeHandles(), buildSvelteExpressionTextMap() (+91 more)

### Community 13 - "compilerOptions"
Cohesion: 0.07
Nodes (25): compilerOptions, outDir, extends, include, compilerOptions, allowSyntheticDefaultImports, baseUrl, declaration (+17 more)

### Community 14 - "Session"
Cohesion: 0.07
Nodes (4): InMemorySessionRepository, Session, SessionProps, PrismaSessionRepository

### Community 15 - "main.tsx"
Cohesion: 0.17
Nodes (11): App(), queryClient, router, applyTheme(), getInitialTheme(), saveTheme(), Theme, AlertProps (+3 more)

### Community 16 - "RegisterForm.tsx"
Cohesion: 0.18
Nodes (20): useForgotPassword(), ForgotPasswordForm(), ForgotPasswordValues, LoginForm(), LoginFormValues, RegisterForm(), RegisterFormValues, useResetPassword() (+12 more)

### Community 17 - "compilerOptions"
Cohesion: 0.09
Nodes (21): compilerOptions, allowImportingTsExtensions, baseUrl, isolatedModules, jsx, lib, module, moduleDetection (+13 more)

### Community 18 - "@nestjs/common"
Cohesion: 0.09
Nodes (9): @nestjs/platform-socket.io@^11.0.11, @prisma/client@^6.4.1, AppController, AppService, AuthModule, PrismaService, @nestjs/common, @nestjs/platform-socket.io (+1 more)

### Community 19 - "resumeSession"
Cohesion: 0.04
Nodes (88): applyParamDefaults(), applyParamValue(), applySavedParamValues(), applySavedSessionMeta(), buildParamsPanel(), captureAndEmit(), checkpointPayload(), clampVariantIndex() (+80 more)

### Community 20 - "compilerOptions"
Cohesion: 0.09
Nodes (20): compilerOptions, baseUrl, outDir, paths, rootDir, extends, include, compilerOptions (+12 more)

### Community 21 - "client/package.json"
Cohesion: 0.07
Nodes (34): dependencies, @chess/shared@workspace:*, react@^19.0.0, react-dom@^19.0.0, react-hook-form@^7.92.0, react-router-dom@^7.18.5, @tanstack/react-query@^5.107.1, devDependencies (+26 more)

### Community 22 - "i18n/index.ts"
Cohesion: 0.18
Nodes (13): availableLocales, dictionaries, getLocale(), modules, setLocale(), en, Messages, ru (+5 more)

### Community 24 - "auth.controller.ts"
Cohesion: 0.10
Nodes (6): socket.io@^4.8.1, UseWsAuth(), HttpAuthGuard, WsAuthGuard, DEFAULT_CODES, socket.io

### Community 25 - "token.service.ts"
Cohesion: 0.13
Nodes (12): nodemailer@^10.5.0, IMailer, RecordingMailer, ConsoleMailer, createMailer(), SmtpMailer, MailConfig, appConfig (+4 more)

### Community 27 - "room.events.ts"
Cohesion: 0.20
Nodes (4): PlayerJoinedRoomEvent, PlayerLeftRoomEvent, RoomCreatedEvent, RoomGameStartedEvent

### Community 28 - "postgres"
Cohesion: 0.11
Nodes (18): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, interval, retries, test, timeout, container_name (+10 more)

### Community 29 - "20261112120000_auth_sessions/migration.sql"
Cohesion: 0.18
Nodes (16): "games", "rooms", rooms_game_id_key, "users", users_email_key, users_username_key, "email_outbox", email_outbox_next_attempt_at_idx (+8 more)

### Community 30 - "SessionService"
Cohesion: 0.10
Nodes (9): AccessPayload, AuthResult, AuthTokens, RefreshPayload, RefreshResult, RequestMeta, SessionService, TokenService (+1 more)

### Community 31 - "showToast"
Cohesion: 0.07
Nodes (58): abandonForeignSession(), abandonSupersededGo(), abortSvelteComponentInjection(), cleanup(), cleanupAcceptedSession(), clearMountErrorCard(), clearScrollY(), clearSession() (+50 more)

### Community 32 - "TimeControl"
Cohesion: 0.13
Nodes (4): GameCreationOptions, TimeControl, TimeControlProps, ValueObject

### Community 33 - "shared/package.json"
Cohesion: 0.15
Nodes (14): devDependencies, rimraf@^6.0.1, typescript@^5.8.2, rimraf, typescript, main, name, private (+6 more)

### Community 34 - "IUserRepository"
Cohesion: 0.13
Nodes (6): @nestjs/schedule@^6.1.3, UNVERIFIED_USER_TTL_MS, AuthCleanupService, CleanupUserRepository, IUserRepository, @nestjs/schedule

### Community 35 - "modern-screenshot.umd.js"
Cohesion: 0.09
Nodes (53): ae(), be(), bt(), Ce(), Ct(), de(), dt(), _e() (+45 more)

### Community 36 - "el"
Cohesion: 0.08
Nodes (56): actionLabel(), applyConfigureBarChrome(), bindConfigureCountPillTooltip(), bindConfigureInlineControlHover(), bindConfigureModifierPillHover(), buildConfigureActionControl(), buildConfigureCountControl(), buildConfigureRow() (+48 more)

### Community 37 - "RoomId"
Cohesion: 0.10
Nodes (4): FakeRoomRepository, IRoomRepository, RoomId, PrismaRoomRepository

### Community 38 - "tasks"
Cohesion: 0.12
Nodes (16): dependsOn, outputs, cache, cache, persistent, dependsOn, $schema, tasks (+8 more)

### Community 39 - "IEmailOutboxRepository"
Cohesion: 0.07
Nodes (8): EmailMessage, EmailOutboxRecord, IEmailOutboxRepository, EmailQueueService, InMemoryEmailOutbox, StoredEmail, RecordingEmailQueue, PrismaEmailOutboxRepository

### Community 40 - "GameGateway"
Cohesion: 0.14
Nodes (3): CurrentUser, GameGateway, RoomController

### Community 41 - "HomePage.tsx"
Cohesion: 0.27
Nodes (8): logout(), logoutAll(), clearSessionCache(), useLogout(), useLogoutAll(), LogoutAllButton(), LogoutButton(), HomePage()

### Community 43 - "game/domain/index.ts"
Cohesion: 0.16
Nodes (4): GameClientGameOptions, IGameClient, StartGameResult, MonolithGameClient

### Community 44 - "chess.ts"
Cohesion: 0.11
Nodes (18): ChessMoveDto, Color, CreateRoomDto, DrawReason, GameErrorDto, GameStateDto, GameStatus, JoinRoomDto (+10 more)

### Community 45 - "main.ts"
Cohesion: 0.14
Nodes (11): cookie-parser@^1.4.7, @nestjs/core@^11.0.11, @nestjs/swagger@^12.0.5, AppModule, bootstrap(), assertRequiredEnv(), AllExceptionsFilter, SocketAdapter (+3 more)

### Community 46 - "auth.service.spec.ts"
Cohesion: 0.12
Nodes (9): bcryptjs@^3.0.3, EmailTokenKind, EmailTokenRecord, FakeJwtService, InMemoryEmailTokenRepository, makeUser(), prehash(), PrismaEmailTokenRepository (+1 more)

### Community 47 - "initPageChat"
Cohesion: 0.08
Nodes (53): agentHasWorkInFlight(), applyGlobalBarLabelState(), armPageChatForTyping(), attachSteerFocusDebug(), attachSteerFocusGuard(), buildSteerProcessingDots(), buildSteerQueueHint(), clearSteerAwaitTimer() (+45 more)

### Community 48 - "game.service.ts"
Cohesion: 0.14
Nodes (6): chess.js@^1.0.0-beta.9, agedGame(), started(), timeControl(), GameSnapshot, chess.js

### Community 49 - "auth-acceptance.mjs"
Cohesion: 0.24
Nodes (7): cookieFrom(), json(), main(), prisma, request(), suffix, waitForVerificationToken()

### Community 50 - "Player"
Cohesion: 0.13
Nodes (3): started(), Player, started()

### Community 51 - "FenString"
Cohesion: 0.18
Nodes (7): GameProps, MoveOutcome, apply(), fenAfter(), move(), FenString, playE4()

### Community 52 - "connectSSE"
Cohesion: 0.13
Nodes (47): applyLiveBarPreference(), beginNewLiveConfiguration(), buildPickedAnchorSnapshot(), cancelEditing(), cancelEditingToPicking(), cancelInsertConfigure(), clearAnnotations(), clearInsertPicking() (+39 more)

### Community 53 - "actOnAgentTarget"
Cohesion: 0.11
Nodes (41): actOnAgentTarget(), agentTargetBusyReason(), agentTargetOverlayGone(), agentTargetTaken(), claimAgentTarget(), claimAndActOnAgentTarget(), clearStoredManualApplyState(), declineAgentTargetBusy() (+33 more)

### Community 54 - "scripts"
Cohesion: 0.17
Nodes (12): scripts, build, check:auth, clean, dev, prisma:deploy, prisma:generate, prisma:migrate (+4 more)

### Community 55 - "compilerOptions"
Cohesion: 0.18
Nodes (10): compilerOptions, allowSyntheticDefaultImports, composite, module, moduleResolution, noEmit, skipLibCheck, strict (+2 more)

### Community 56 - "renderDesignVisual"
Cohesion: 0.07
Nodes (41): buildCollapsible(), buildColorModels(), buildDesignHeader(), buildListHtml(), buildRadiiModels(), buildTypographyModels(), copyToClipboard(), cssSafe() (+33 more)

### Community 57 - "room.aggregate.ts"
Cohesion: 0.11
Nodes (10): RoomCreationOptions, RoomProps, MAX_INCREMENT_SECONDS, MAX_OBSERVERS, MAX_TIME_CONTROL_MINUTES, MIN_TIME_CONTROL_MINUTES, ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH (+2 more)

### Community 58 - "applyEditing"
Cohesion: 0.07
Nodes (39): addManualContextText(), applyEditing(), buildLocatorForLeaf(), canRestoreManualEditElement(), collectEditableTextRows(), visit(), collectManualContextPieces(), walk() (+31 more)

### Community 59 - "GameId"
Cohesion: 0.13
Nodes (4): IGameRepository, GameId, PrismaGameRepository, Uuid

### Community 60 - "room.service.ts"
Cohesion: 0.10
Nodes (5): JoinRoomResult, FakeEventBus, FakeGameClient, setup(), RoomPresenter

### Community 61 - "initGlobalBar"
Cohesion: 0.11
Nodes (31): agentStatusText(), barPaletteForTheme(), brandMarkSvg(), clearSteerFocusRecoverTimer(), designPanelCss(), detectPageTheme(), ensureAgentPollTooltip(), fetchAgentPollingStatus() (+23 more)

### Community 62 - "nest-cli.json"
Cohesion: 0.22
Nodes (8): collection, compilerOptions, deleteOutDir, plugins, tsConfigPath, entryFile, $schema, sourceRoot

### Community 64 - "allowBuilds"
Cohesion: 0.22
Nodes (8): allowBuilds, esbuild, @parcel/watcher, prisma, @prisma/client, @prisma/engines, @scarf/scarf, packages

### Community 65 - "SessionsPanel.tsx"
Cohesion: 0.46
Nodes (6): fetchSessions(), revokeSession(), sessionsKey, useRevokeSession(), useSessions(), SessionsPanel()

### Community 67 - "createLiveBrowserDomHelpers"
Cohesion: 0.14
Nodes (18): createLiveBrowserDomHelpers(), activeElementDeep(), cloneWithoutChrome(), copyTextViaSelection(), cssId(), liveUiRoot(), makeFrozenAnchor(), own() (+10 more)

### Community 68 - "createLiveBrowserSessionState"
Cohesion: 0.19
Nodes (17): createLiveBrowserSessionState(), clearHandled(), clearScrollY(), clearSession(), isHandled(), loadSession(), markHandled(), nextCheckpointRevision() (+9 more)

### Community 74 - "onAnnotDown"
Cohesion: 0.18
Nodes (19): applyPlaceholderDimensions(), beginEditPin(), buildAnnotationsForCapture(), buildPinElement(), cancelEditingPin(), finalizeEditingPin(), initAnnotOverlay(), localCoords() (+11 more)

### Community 75 - "scheduleAcceptCleanup"
Cohesion: 0.18
Nodes (17): acceptedDomAlreadyClean(), clearHandledWrapperReloadStamp(), commitAcceptedSvelteComponentToDom(), commitAcceptedVariantToDom(), deferredRecoverySuperseded(), ensureAcceptedDomClean(), findAcceptedRuntimeWrappers(), handledWrapperReloadKey() (+9 more)

### Community 76 - "room.module.ts"
Cohesion: 0.18
Nodes (3): GAME_CLIENT, ROOM_REPOSITORY, RoomModule

### Community 78 - "MakeMoveDto"
Cohesion: 0.20
Nodes (3): ChessMoveInputDto, GameIdDto, MakeMoveDto

### Community 81 - "FakeEventBus"
Cohesion: 0.25
Nodes (3): FakeEventBus, FakeGameRepository, setup()

### Community 82 - "live-browser-ignores.js"
Cohesion: 0.52
Nodes (6): globToRegex(), matchesScope(), normalizeIgnoreRule(), normalizeIgnoreValue(), pageCandidates(), resolveDetectIgnores()

## Knowledge Gaps
- **19 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@nestjs/common` connect `@nestjs/common` to `IUserRepository`, `auth.constants.ts`, `devDependencies`, `dependencies`, `IEmailOutboxRepository`, `game.gateway.ts`, `IDomainEvent`, `game.aggregate.ts`, `game/domain/index.ts`, `main.ts`, `auth.service.spec.ts`, `room.module.ts`, `game.service.ts`, `game.module.ts`, `shared.module.ts`, `auth.controller.ts`, `token.service.ts`, `room.service.ts`?**
  _High betweenness centrality (0.058) - this node is a cross-community bridge._
- **Should `auth.controller.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07239819004524888 - nodes in this community are weakly interconnected._
- **Why does `User` connect `User` to `auth.controller.ts`, `IUserRepository`, `auth.constants.ts`, `IDomainEvent`, `AuthService`, `auth.service.spec.ts`, `auth-acceptance.mjs`, `@nestjs/common`, `auth.controller.ts`, `token.service.ts`, `SessionService`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Should `apiRequest` be split into smaller, more focused modules?**
  _Cohesion score 0.12010796221322537 - nodes in this community are weakly interconnected._
- **Why does `Game` connect `Game` to `TimeControl`, `IDomainEvent`, `game.aggregate.ts`, `Move`, `Player`, `FenString`, `GameId`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Should `scripts` be split into smaller, more focused modules?**
  _Cohesion score 0.06312292358803986 - nodes in this community are weakly interconnected._
- **Should `auth.constants.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11411411411411411 - nodes in this community are weakly interconnected._