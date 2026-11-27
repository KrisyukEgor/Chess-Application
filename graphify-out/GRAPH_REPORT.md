# Graph Report - Chess-Application  (2026-11-27)

## Corpus Check
- 234 files · ~344,047 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 12 file(s) not represented in the graph (top: (none) 7, .cmd 1, .css 1)

## Summary
- 2182 nodes · 5694 edges · 85 communities (68 shown, 17 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 231 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `5b67cdee`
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
- live-browser.js
- compilerOptions
- Session
- main.tsx
- RegisterForm.tsx
- compilerOptions
- app.module.ts
- startVariantObserver
- compilerOptions
- client/package.json
- ru.ts
- @nestjs/common
- mountSvelteComponentVariant
- token.service.ts
- resolveLiveInjectionAnchor
- room.events.ts
- postgres
- 20261112120000_auth_sessions/migration.sql
- SessionService
- connectSSE
- TimeControl
- shared/package.json
- RoomController
- modern-screenshot.umd.js
- el
- RoomId
- tasks
- IEmailOutboxRepository
- GameGateway
- HomePage.tsx
- actOnAgentTarget
- room.service.spec.ts
- chess.ts
- Uuid
- auth.service.spec.ts
- initPageChat
- .create
- auth-acceptance.mjs
- Player
- Move
- hasTextRows
- actOnAgentTarget
- scripts
- compilerOptions
- PresenceService
- room.aggregate.ts
- handleGo
- PrismaGameRepository
- room.controller.ts
- initGlobalBar
- nest-cli.json
- Room
- allowBuilds
- syncEditBadgeHitProxies
- startVoice
- createLiveBrowserDomHelpers
- createLiveBrowserSessionState
- onAnnotDown
- scheduleAcceptCleanup
- room.module.ts
- @chess/shared@workspace:*
- MakeMoveDto
- rxjs@^7.8.2
- live-browser-ignores.js
- TimeControlInputDto
- RedisService

## God Nodes (most connected - your core abstractions)
1. `Game` - 86 edges
2. `Room` - 61 edges
3. `User` - 53 edges
4. `@nestjs/common` - 44 edges
5. `connectSSE()` - 38 edges
6. `Session` - 38 edges
7. `UserId` - 36 edges
8. `GameService` - 36 edges
9. `setLiveState()` - 34 edges
10. `showToast()` - 33 edges

## Surprising Connections (you probably didn't know these)
- `init()` --indirect_call--> `stopFocusOutIntoChrome()`  [INFERRED]
  .opencode/skills/impeccable/scripts/live-browser.js → .opencode/skills/impeccable/scripts/live-browser-dom.js
- `useSession()` --indirect_call--> `fetchSession()`  [INFERRED]
  apps/client/src/entities/user/model/use-session.ts → apps/client/src/entities/user/api/auth.ts
- `useLogoutAll()` --indirect_call--> `logoutAll()`  [INFERRED]
  apps/client/src/features/logout/model/use-logout.ts → apps/client/src/entities/user/api/auth.ts
- `JoinRoomResult` --references--> `Room`  [EXTRACTED]
  apps/server/src/room/application/room.service.ts → apps/server/src/room/domain/aggregate-roots/room.aggregate.ts
- `enableInlineEdit()` --indirect_call--> `own()`  [INFERRED]
  .opencode/skills/impeccable/scripts/live-browser.js → .opencode/skills/impeccable/scripts/live-browser-dom.js

## Import Cycles
- None detected.

## Communities (85 total, 17 thin omitted)

### Community 0 - "auth.controller.ts"
Cohesion: 0.08
Nodes (12): PASSWORD_REGEX, USERNAME_REGEX, AuthController, AuthCookies, cookieOptions(), AuthPresenter, UseAuth(), ForgotPasswordDto (+4 more)

### Community 1 - "apiRequest"
Cohesion: 0.11
Nodes (26): fetchSession(), logoutAll(), clearSessionCache(), sessionKey, useForgotPassword(), useLogin(), useRegister(), useResetPassword() (+18 more)

### Community 2 - "scripts"
Cohesion: 0.06
Nodes (41): devDependencies, eslint@^9.21.0, eslint-config-prettier@^10.0.1, @eslint/js@^9.21.0, eslint-plugin-simple-import-sort@^12.1.1, globals@^17.14.0, prettier@^3.5.2, turbo@^2.4.4 (+33 more)

### Community 3 - "auth.constants.ts"
Cohesion: 0.10
Nodes (30): ACCESS_SESSION_CACHE_MS, BCRYPT_COST, BCRYPT_PREHASH, EMAIL_BATCH_SIZE, EMAIL_MAX_ATTEMPTS, EMAIL_OUTBOX_REPOSITORY, EMAIL_POLL_INTERVAL_MS, EMAIL_RATE_PER_HOUR (+22 more)

### Community 4 - "devDependencies"
Cohesion: 0.07
Nodes (40): devDependencies, jest@^30.5.2, @nestjs/cli@^11.0.5, @nestjs/schematics@^11.0.2, nodemon@^3.1.14, prisma@^6.4.1, rimraf@^6.0.1, ts-jest@^29.4.15 (+32 more)

### Community 5 - "router.tsx"
Cohesion: 0.12
Nodes (22): RequireSession(), PrivateLayout(), PublicLayout(), useSession(), ForgotPasswordForm(), LoginForm(), ConfirmEmailPage(), ForgotPasswordPage() (+14 more)

### Community 6 - "dependencies"
Cohesion: 0.07
Nodes (29): dependencies, bcryptjs@^3.0.3, chess.js@^1.0.0-beta.9, cookie-parser@^1.4.7, ioredis@^6.1.0, @nestjs/common@^11.0.11, @nestjs/config@^12.0.1, @nestjs/core@^11.0.11 (+21 more)

### Community 7 - "game.service.ts"
Cohesion: 0.11
Nodes (9): UseWsAuth(), HttpAuthGuard, WsAuthGuard, GAME_REPOSITORY, MOVE_LOCK_TTL_MS, GameSnapshot, GamePresenter, @nestjs/websockets (+1 more)

### Community 8 - "IDomainEvent"
Cohesion: 0.13
Nodes (8): FakeEventBus, perft(), EventHandler, IEventBus, AggregateRoot, IDomainEvent, InMemoryEventBus, chess.js

### Community 9 - "User"
Cohesion: 0.05
Nodes (7): IEmailTokenRepository, CleanupUserRepository, AuthService, InMemoryUserRepository, User, IUserRepository, PrismaUserRepository

### Community 10 - "Game"
Cohesion: 0.07
Nodes (8): GameService, FakeGameRepository, setup(), MoveTiming, Game, MoveOutcome, GameFinishedEvent, IGameRepository

### Community 11 - "game.aggregate.ts"
Cohesion: 0.08
Nodes (14): class-transformer@^0.5.1, class-validator@^0.15.1, DrawOffer, TakebackRequest, ABANDONMENT_MS, AUTO_ABORT_MS, MAX_RTT_COMPENSATION_MS, PROMOTION_PIECES (+6 more)

### Community 12 - "live-browser.js"
Cohesion: 0.03
Nodes (141): absolutizeUrls(), addManualContextText(), applyPlaceholderSizingStyles(), averageRgb01(), bindConfigureModifierPillHover(), bufferToBase64(), buildCollapsible(), buildColorModels() (+133 more)

### Community 13 - "compilerOptions"
Cohesion: 0.07
Nodes (25): compilerOptions, outDir, extends, include, compilerOptions, allowSyntheticDefaultImports, baseUrl, declaration (+17 more)

### Community 14 - "Session"
Cohesion: 0.07
Nodes (4): InMemorySessionRepository, Session, SessionProps, PrismaSessionRepository

### Community 15 - "main.tsx"
Cohesion: 0.13
Nodes (15): App(), queryClient, router, API_BASE, FALLBACK_LOCALE, LOCALE_STORAGE_KEY, THEME_STORAGE_KEY, applyTheme() (+7 more)

### Community 16 - "RegisterForm.tsx"
Cohesion: 0.14
Nodes (17): react-hook-form@^7.92.0, ForgotPasswordValues, LoginFormValues, RegisterForm(), RegisterFormValues, ResetPasswordForm(), ResetPasswordValues, useVerifyEmail() (+9 more)

### Community 17 - "compilerOptions"
Cohesion: 0.09
Nodes (21): compilerOptions, allowImportingTsExtensions, baseUrl, isolatedModules, jsx, lib, module, moduleDetection (+13 more)

### Community 18 - "app.module.ts"
Cohesion: 0.13
Nodes (7): @nestjs/schedule@^6.1.3, AppController, AppService, AuthModule, appConfig, SharedModule, @nestjs/schedule

### Community 19 - "startVariantObserver"
Cohesion: 0.10
Nodes (45): applyParamDefaults(), applyParamValue(), applyPlaceholderDimensions(), applySavedParamValues(), buildParamsPanel(), closedClipPath(), completeParameterGenerationIfReady(), completeParameterPublication() (+37 more)

### Community 20 - "compilerOptions"
Cohesion: 0.09
Nodes (20): compilerOptions, baseUrl, outDir, paths, rootDir, extends, include, compilerOptions (+12 more)

### Community 21 - "client/package.json"
Cohesion: 0.07
Nodes (33): dependencies, @chess/shared@workspace:*, react@^19.0.0, react-dom@^19.0.0, react-router-dom@^7.18.5, @tanstack/react-query@^5.107.1, devDependencies, rimraf@^6.0.1 (+25 more)

### Community 22 - "ru.ts"
Cohesion: 0.50
Nodes (3): en, Messages, ru

### Community 23 - "@nestjs/common"
Cohesion: 0.15
Nodes (6): AuthCleanupService, PresenceRecord, EVENT_BUS, REDIS_SERVICE, PrismaService, @nestjs/common

### Community 24 - "mountSvelteComponentVariant"
Cohesion: 0.14
Nodes (20): applyOriginalAttrsToSvelteAnchor(), commitAcceptedSvelteComponentToDom(), componentModuleCandidates(), cyclingCounterText(), cyclingShownVariant(), describeMountFailure(), detectDevServerBase(), findInsertAnchorInDom() (+12 more)

### Community 25 - "token.service.ts"
Cohesion: 0.10
Nodes (14): AppModule, IMailer, ConsoleMailer, createMailer(), SmtpMailer, MailConfig, bootstrap(), AppConfig (+6 more)

### Community 26 - "resolveLiveInjectionAnchor"
Cohesion: 0.16
Nodes (19): buildSvelteExpressionTextMap(), buildSveltePropValuesFromLiveElement(), buildSveltePropValuesV2(), cloneWithoutElements(), collectTextNodes(), collectVisibleTexts(), cssEscapeIdent(), elementMatchesOriginalMarkup() (+11 more)

### Community 27 - "room.events.ts"
Cohesion: 0.25
Nodes (5): PlayerJoinedRoomEvent, PlayerLeftRoomEvent, RoomCreatedEvent, RoomGameStartedEvent, DomainEvent

### Community 28 - "postgres"
Cohesion: 0.09
Nodes (26): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, interval, retries, test, timeout, container_name (+18 more)

### Community 29 - "20261112120000_auth_sessions/migration.sql"
Cohesion: 0.18
Nodes (16): "games", "rooms", rooms_game_id_key, "users", users_email_key, users_username_key, "email_outbox", email_outbox_next_attempt_at_idx (+8 more)

### Community 30 - "SessionService"
Cohesion: 0.08
Nodes (9): AccessPayload, AuthResult, AuthTokens, RefreshPayload, RefreshResult, RequestMeta, SessionService, TokenService (+1 more)

### Community 31 - "connectSSE"
Cohesion: 0.05
Nodes (85): abandonForeignSession(), abandonSupersededGo(), abortSvelteComponentInjection(), applyLiveBarPreference(), applySavedSessionMeta(), captureAndEmit(), checkpointPayload(), clampVariantIndex() (+77 more)

### Community 32 - "TimeControl"
Cohesion: 0.15
Nodes (3): TimeControl, TimeControlProps, ValueObject

### Community 33 - "shared/package.json"
Cohesion: 0.15
Nodes (14): devDependencies, rimraf@^6.0.1, typescript@^5.8.2, rimraf, typescript, main, name, private (+6 more)

### Community 35 - "modern-screenshot.umd.js"
Cohesion: 0.09
Nodes (53): ae(), be(), bt(), Ce(), Ct(), de(), dt(), _e() (+45 more)

### Community 36 - "el"
Cohesion: 0.06
Nodes (86): actionLabel(), applyConfigureBarChrome(), barPaletteForTheme(), beginNewLiveConfiguration(), bindConfigureCountPillTooltip(), bindConfigureInlineControlHover(), buildConfigureActionControl(), buildConfigureCountControl() (+78 more)

### Community 37 - "RoomId"
Cohesion: 0.11
Nodes (5): FakeRoomRepository, IRoomRepository, RoomCode, RoomId, PrismaRoomRepository

### Community 38 - "tasks"
Cohesion: 0.12
Nodes (16): dependsOn, outputs, cache, cache, persistent, dependsOn, $schema, tasks (+8 more)

### Community 39 - "IEmailOutboxRepository"
Cohesion: 0.07
Nodes (9): EmailMessage, EmailOutboxRecord, IEmailOutboxRepository, EmailQueueService, InMemoryEmailOutbox, RecordingMailer, StoredEmail, RecordingEmailQueue (+1 more)

### Community 40 - "GameGateway"
Cohesion: 0.24
Nodes (4): CurrentUser, GameIdDto, GameGateway, setup()

### Community 41 - "HomePage.tsx"
Cohesion: 0.19
Nodes (12): logout(), fetchSessions(), revokeSession(), useLogout(), useLogoutAll(), LogoutAllButton(), LogoutButton(), sessionsKey (+4 more)

### Community 42 - "actOnAgentTarget"
Cohesion: 0.31
Nodes (16): actOnAgentTarget(), agentTargetBusyReason(), agentTargetOverlayGone(), agentTargetTaken(), claimAgentTarget(), claimAndActOnAgentTarget(), declineAgentTargetBusy(), declineAgentTargetUnresolvable() (+8 more)

### Community 43 - "room.service.spec.ts"
Cohesion: 0.13
Nodes (7): GameClientGameOptions, IGameClient, StartGameResult, FakeEventBus, FakeGameClient, setup(), MonolithGameClient

### Community 44 - "chess.ts"
Cohesion: 0.11
Nodes (18): ChessMoveDto, Color, CreateRoomDto, DrawReason, GameErrorDto, GameStateDto, GameStatus, JoinRoomDto (+10 more)

### Community 45 - "Uuid"
Cohesion: 0.22
Nodes (3): UserProps, UserRole, Uuid

### Community 46 - "auth.service.spec.ts"
Cohesion: 0.13
Nodes (8): EmailTokenKind, EmailTokenRecord, FakeJwtService, InMemoryEmailTokenRepository, makeUser(), prehash(), PrismaEmailTokenRepository, bcryptjs

### Community 47 - "initPageChat"
Cohesion: 0.13
Nodes (34): applyGlobalBarLabelState(), armPageChatForTyping(), attachSteerFocusDebug(), attachSteerFocusGuard(), clearSteerAwaitTimer(), clearSteerFocusRecoverTimer(), collapsePageChat(), expandPageChat() (+26 more)

### Community 48 - ".create"
Cohesion: 0.32
Nodes (7): agedGame(), staleGame(), started(), GameCreationOptions, started(), startedGame(), started()

### Community 49 - "auth-acceptance.mjs"
Cohesion: 0.18
Nodes (9): @prisma/client@^6.4.1, cookieFrom(), json(), main(), prisma, request(), suffix, waitForVerificationToken() (+1 more)

### Community 51 - "Move"
Cohesion: 0.09
Nodes (8): GameProps, apply(), fenAfter(), move(), MoveMadeEvent, FenString, Move, playE4()

### Community 53 - "actOnAgentTarget"
Cohesion: 0.16
Nodes (28): clearStoredManualApplyState(), dismissToast(), fetchPendingCount(), handleManualEditActivity(), hidePendingApplyDock(), manualApplyLoadingText(), manualApplyStateKey(), manualEditEventForCurrentPage() (+20 more)

### Community 54 - "scripts"
Cohesion: 0.17
Nodes (12): scripts, build, check:auth, clean, dev, prisma:deploy, prisma:generate, prisma:migrate (+4 more)

### Community 55 - "compilerOptions"
Cohesion: 0.18
Nodes (10): compilerOptions, allowSyntheticDefaultImports, composite, module, moduleResolution, noEmit, skipLibCheck, strict (+2 more)

### Community 57 - "room.aggregate.ts"
Cohesion: 0.12
Nodes (10): GameId, RoomCreationOptions, RoomProps, MAX_INCREMENT_SECONDS, MAX_OBSERVERS, MAX_TIME_CONTROL_MINUTES, MIN_TIME_CONTROL_MINUTES, ROOM_CODE_ALPHABET (+2 more)

### Community 58 - "handleGo"
Cohesion: 0.13
Nodes (26): applyEditing(), buildInsertPlaceholderSnapshotFromDom(), buildLocatorForLeaf(), buildPickedAnchorSnapshot(), copyEditContainerContext(), copyEditLeafContext(), disableInlineEdit(), documentRefForElement() (+18 more)

### Community 60 - "room.controller.ts"
Cohesion: 0.21
Nodes (3): CreateRoomDto, JoinRoomDto, RoomPresenter

### Community 61 - "initGlobalBar"
Cohesion: 0.11
Nodes (28): agentHasWorkInFlight(), agentStatusText(), brandMarkSvg(), stopFocusOutIntoChrome(), ensureAgentPollTooltip(), ensureSpinKeyframes(), fetchAgentPollingStatus(), hideAgentPollTooltip() (+20 more)

### Community 62 - "nest-cli.json"
Cohesion: 0.22
Nodes (8): collection, compilerOptions, deleteOutDir, plugins, tsConfigPath, entryFile, $schema, sourceRoot

### Community 63 - "Room"
Cohesion: 0.10
Nodes (3): UserId, RoomService, Room

### Community 64 - "allowBuilds"
Cohesion: 0.22
Nodes (8): allowBuilds, esbuild, @parcel/watcher, prisma, @prisma/client, @prisma/engines, @scarf/scarf, packages

### Community 65 - "syncEditBadgeHitProxies"
Cohesion: 0.27
Nodes (10): bindEditBadgeProxy(), editBadgeProxyTargets(), initEditBadge(), initEditBadgeHitProxies(), positionEditBadge(), proxyMouseEvent(), setImportantStyle(), styleEditBadgeProxy() (+2 more)

### Community 66 - "startVoice"
Cohesion: 0.36
Nodes (9): finishVoiceSession(), isEmbeddedPreviewBrowser(), releaseVoiceEngine(), startVoice(), steerSpeechRecognitionCtor(), steerVoiceErrorMessage(), steerVoiceUnavailableMessage(), stopVoice() (+1 more)

### Community 67 - "createLiveBrowserDomHelpers"
Cohesion: 0.10
Nodes (24): collectEditableTextRows(), visit(), createLiveBrowserDomHelpers(), activeElementDeep(), cloneWithoutChrome(), copyTextViaSelection(), cssId(), liveUiRoot() (+16 more)

### Community 68 - "createLiveBrowserSessionState"
Cohesion: 0.19
Nodes (17): createLiveBrowserSessionState(), clearHandled(), clearScrollY(), clearSession(), isHandled(), loadSession(), markHandled(), nextCheckpointRevision() (+9 more)

### Community 74 - "onAnnotDown"
Cohesion: 0.16
Nodes (20): beginEditPin(), buildAnnotationsForCapture(), buildPinElement(), cancelEditingPin(), clampPlaceholderSize(), finalizeEditingPin(), initAnnotOverlay(), localCoords() (+12 more)

### Community 75 - "scheduleAcceptCleanup"
Cohesion: 0.23
Nodes (14): acceptedDomAlreadyClean(), clearHandledWrapperReloadStamp(), commitAcceptedVariantToDom(), deferredRecoverySuperseded(), ensureAcceptedDomClean(), findAcceptedRuntimeWrappers(), handledWrapperReloadKey(), reloadAfterMissingAcceptedDom() (+6 more)

### Community 76 - "room.module.ts"
Cohesion: 0.22
Nodes (5): GameModule, GAME_CLIENT, ROOM_REPOSITORY, JoinRoomResult, RoomModule

### Community 82 - "live-browser-ignores.js"
Cohesion: 0.52
Nodes (6): globToRegex(), matchesScope(), normalizeIgnoreRule(), normalizeIgnoreValue(), pageCandidates(), resolveDetectIgnores()

## Knowledge Gaps
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@nestjs/common` connect `@nestjs/common` to `auth.controller.ts`, `auth.constants.ts`, `devDependencies`, `dependencies`, `IEmailOutboxRepository`, `game.service.ts`, `IDomainEvent`, `game.aggregate.ts`, `room.module.ts`, `room.service.spec.ts`, `auth.service.spec.ts`, `app.module.ts`, `token.service.ts`, `room.controller.ts`, `SessionService`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._
- **Should `auth.controller.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07756813417190776 - nodes in this community are weakly interconnected._
- **Why does `Game` connect `Game` to `TimeControl`, `game.service.ts`, `IDomainEvent`, `GameGateway`, `game.aggregate.ts`, `.create`, `Player`, `Move`, `PrismaGameRepository`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **Should `apiRequest` be split into smaller, more focused modules?**
  _Cohesion score 0.10963455149501661 - nodes in this community are weakly interconnected._
- **Why does `User` connect `User` to `auth.controller.ts`, `auth.constants.ts`, `IDomainEvent`, `Uuid`, `auth.service.spec.ts`, `auth-acceptance.mjs`, `@nestjs/common`, `token.service.ts`, `SessionService`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._
- **Should `scripts` be split into smaller, more focused modules?**
  _Cohesion score 0.06312292358803986 - nodes in this community are weakly interconnected._
- **Should `auth.constants.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.1039136302294197 - nodes in this community are weakly interconnected._