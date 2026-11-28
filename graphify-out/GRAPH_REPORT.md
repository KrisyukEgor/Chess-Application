# Graph Report - Chess-Application  (2026-11-29)

## Corpus Check
- 288 files · ~384,980 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 12 file(s) not represented in the graph (top: (none) 7, .cmd 1, .css 1)

## Summary
- 2451 nodes · 6351 edges · 95 communities (75 shown, 20 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 246 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `fe68eb09`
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
- packages_shared_dist_index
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
- RoomController
- modern-screenshot.umd.js
- el
- RoomId
- tasks
- IEmailOutboxRepository
- GameGateway
- use-logout.ts
- IUserRepository
- GameId
- GameView.tsx
- captureElementToBlob
- auth.service.spec.ts
- initPageChat
- RoomService
- actOnAgentTarget
- game.service.ts
- TimeControl
- history.controller.ts
- showToast
- scripts
- compilerOptions
- HomePage.tsx
- room.aggregate.ts
- setLiveState
- Player
- HistoryRecord
- server/package.json
- nest-cli.json
- Room
- allowBuilds
- history.presenter.ts
- scheduleAcceptCleanup
- createLiveBrowserDomHelpers
- createLiveBrowserSessionState
- room.controller.ts
- enableInlineEdit
- react
- pgn.ts
- FakeEventBus
- @chess/shared@workspace:*
- passport@^0.7.0
- live-browser-ignores.js
- use-game.ts
- HistoryService
- @nestjs/common
- @nestjs/cli@^11.0.5
- monolith-user.client.ts
- nodemon@^3.1.14
- rimraf@^6.0.1
- tsc-alias@^1.9.7
- @types/bcryptjs@^3.0.0
- typescript@^5.8.2
- hasTextRows

## God Nodes (most connected - your core abstractions)
1. `Game` - 86 edges
2. `Room` - 61 edges
3. `User` - 53 edges
4. `@nestjs/common` - 50 edges
5. `Session` - 38 edges
6. `connectSSE()` - 38 edges
7. `GameService` - 36 edges
8. `UserId` - 36 edges
9. `setLiveState()` - 34 edges
10. `resumeSession()` - 33 edges

## Surprising Connections (you probably didn't know these)
- `useSession()` --indirect_call--> `fetchSession()`  [INFERRED]
  apps/client/src/entities/user/model/use-session.ts → apps/client/src/entities/user/api/auth.ts
- `useLogoutAll()` --indirect_call--> `logoutAll()`  [INFERRED]
  apps/client/src/features/logout/model/use-logout.ts → apps/client/src/entities/user/api/auth.ts
- `init()` --indirect_call--> `stopFocusOutIntoChrome()`  [INFERRED]
  .opencode/skills/impeccable/scripts/live-browser.js → .opencode/skills/impeccable/scripts/live-browser-dom.js
- `teardown()` --indirect_call--> `stopFocusOutIntoChrome()`  [INFERRED]
  .opencode/skills/impeccable/scripts/live-browser.js → .opencode/skills/impeccable/scripts/live-browser-dom.js
- `HistoryPage` --references--> `HistoryRecord`  [EXTRACTED]
  apps/server/src/history/application/history.service.ts → apps/server/src/history/domain/history-record.ts

## Import Cycles
- None detected.

## Communities (95 total, 20 thin omitted)

### Community 0 - "auth.controller.ts"
Cohesion: 0.08
Nodes (12): PASSWORD_REGEX, USERNAME_REGEX, AuthController, AuthCookies, cookieOptions(), AuthPresenter, UseAuth(), ForgotPasswordDto (+4 more)

### Community 1 - "apiRequest"
Cohesion: 0.11
Nodes (26): fetchSession(), logoutAll(), clearSessionCache(), sessionKey, useLogin(), useRegister(), useResetPassword(), ApiError (+18 more)

### Community 2 - "scripts"
Cohesion: 0.06
Nodes (41): devDependencies, eslint@^9.21.0, eslint-config-prettier@^10.0.1, @eslint/js@^9.21.0, eslint-plugin-simple-import-sort@^12.1.1, globals@^17.14.0, prettier@^3.5.2, turbo@^2.4.4 (+33 more)

### Community 3 - "auth.constants.ts"
Cohesion: 0.11
Nodes (28): ACCESS_SESSION_CACHE_MS, BCRYPT_COST, BCRYPT_PREHASH, EMAIL_BATCH_SIZE, EMAIL_MAX_ATTEMPTS, EMAIL_OUTBOX_REPOSITORY, EMAIL_POLL_INTERVAL_MS, EMAIL_RATE_PER_HOUR (+20 more)

### Community 4 - "devDependencies"
Cohesion: 0.09
Nodes (23): devDependencies, jest@^30.5.2, @nestjs/schematics@^11.0.2, prisma@^6.4.1, ts-jest@^29.4.15, ts-node@^10.9.2, tsconfig-paths@^4.2.0, @types/cookie-parser@^1.4.10 (+15 more)

### Community 5 - "i18n/index.ts"
Cohesion: 0.11
Nodes (21): App(), queryClient, PublicLayout(), router, availableLocales, dictionaries, getLocale(), modules (+13 more)

### Community 6 - "dependencies"
Cohesion: 0.08
Nodes (25): dependencies, bcryptjs@^3.0.3, class-transformer@^0.5.1, class-validator@^0.15.1, cookie-parser@^1.4.7, ioredis@^6.1.0, @nestjs/common@^11.0.11, @nestjs/config@^12.0.1 (+17 more)

### Community 7 - "game/domain/index.ts"
Cohesion: 0.16
Nodes (4): AuthModule, GameSnapshot, GameModule, GamePresenter

### Community 8 - "IDomainEvent"
Cohesion: 0.11
Nodes (8): FakeEventBus, EventHandler, IEventBus, AggregateRoot, DomainEvent, IDomainEvent, Entity, InMemoryEventBus

### Community 9 - "User"
Cohesion: 0.08
Nodes (4): CleanupUserRepository, InMemoryUserRepository, User, PrismaUserRepository

### Community 10 - "Game"
Cohesion: 0.08
Nodes (4): GameService, MoveTiming, Game, MoveOutcome

### Community 11 - "@nestjs/common"
Cohesion: 0.09
Nodes (13): @prisma/client@^6.4.1, USER_REPOSITORY, AuthCleanupService, UserProps, UserRole, UseWsAuth(), HttpAuthGuard, WsAuthGuard (+5 more)

### Community 12 - "live-browser.js"
Cohesion: 0.03
Nodes (130): absolutizeUrls(), addManualContextText(), applyGlobalBarLabelState(), applyPlaceholderSizingStyles(), beginEditPin(), bindEditBadgeProxy(), bufferToBase64(), buildAnnotationsForCapture() (+122 more)

### Community 13 - "compilerOptions"
Cohesion: 0.07
Nodes (25): compilerOptions, outDir, extends, include, compilerOptions, allowSyntheticDefaultImports, baseUrl, declaration (+17 more)

### Community 14 - "Session"
Cohesion: 0.07
Nodes (4): InMemorySessionRepository, Session, SessionProps, PrismaSessionRepository

### Community 15 - "renderDesignVisual"
Cohesion: 0.07
Nodes (43): buildCollapsible(), buildColorModels(), buildDesignHeader(), buildListHtml(), buildRadiiModels(), buildTypographyModels(), cssSafe(), designEmptyMessage() (+35 more)

### Community 16 - "RegisterForm.tsx"
Cohesion: 0.10
Nodes (27): react-hook-form@^7.92.0, useForgotPassword(), ForgotPasswordForm(), ForgotPasswordValues, LoginFormValues, RegisterForm(), RegisterFormValues, ResetPasswordForm() (+19 more)

### Community 17 - "compilerOptions"
Cohesion: 0.09
Nodes (21): compilerOptions, allowImportingTsExtensions, baseUrl, isolatedModules, jsx, lib, module, moduleDetection (+13 more)

### Community 18 - "router.tsx"
Cohesion: 0.15
Nodes (6): RequireSession(), PrivateLayout(), useSession(), LoginForm(), LoginPage(), PageLoader()

### Community 19 - "apiRequest"
Cohesion: 0.14
Nodes (19): acceptRematch(), cancelRoom(), createRoom(), getRoom(), getRoomByCode(), joinRoom(), JoinRoomResult, leaveRoom() (+11 more)

### Community 20 - "compilerOptions"
Cohesion: 0.09
Nodes (20): compilerOptions, baseUrl, outDir, paths, rootDir, extends, include, compilerOptions (+12 more)

### Community 21 - "client/package.json"
Cohesion: 0.08
Nodes (30): chess.js@^1.4.0, @chess/shared@workspace:*, devDependencies, rimraf@^6.0.1, @types/node@^22.13.10, @types/react@^19.0.10, @types/react-dom@^19.0.4, typescript@^5.8.2 (+22 more)

### Community 22 - "session.service.ts"
Cohesion: 0.09
Nodes (6): AccessPayload, RefreshPayload, RefreshResult, SessionService, TokenService, ISessionRepository

### Community 23 - "packages_shared_dist_index"
Cohesion: 0.08
Nodes (17): DrawOffer, TakebackRequest, ABANDONMENT_MS, AUTO_ABORT_MS, MAX_RTT_COMPENSATION_MS, PROMOTION_PIECES, UCI_PATTERN, PlayerProps (+9 more)

### Community 24 - "HistoryController"
Cohesion: 0.08
Nodes (3): HistoryQueryDto, HistoryController, TimeControlInputDto

### Community 25 - "token.service.ts"
Cohesion: 0.10
Nodes (13): IMailer, ConsoleMailer, createMailer(), SmtpMailer, MailConfig, bootstrap(), appConfig, AppConfig (+5 more)

### Community 26 - "Move"
Cohesion: 0.09
Nodes (7): GameProps, apply(), fenAfter(), move(), FenString, Move, playE4()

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
Cohesion: 0.25
Nodes (11): parseClock(), parseDate(), parseGame(), parsePgn(), parseTags(), parseWinner(), PgnImportError, PgnImportIssue (+3 more)

### Community 33 - "shared/package.json"
Cohesion: 0.15
Nodes (14): devDependencies, rimraf@^6.0.1, typescript@^5.8.2, rimraf, typescript, main, name, private (+6 more)

### Community 35 - "modern-screenshot.umd.js"
Cohesion: 0.09
Nodes (53): ae(), be(), bt(), Ce(), Ct(), de(), dt(), _e() (+45 more)

### Community 36 - "el"
Cohesion: 0.08
Nodes (52): actionLabel(), applyConfigureBarChrome(), bindConfigureCountPillTooltip(), bindConfigureInlineControlHover(), bindConfigureModifierPillHover(), buildConfigureActionControl(), buildConfigureCountControl(), buildConfigureRow() (+44 more)

### Community 37 - "RoomId"
Cohesion: 0.10
Nodes (4): FakeRoomRepository, IRoomRepository, RoomId, PrismaRoomRepository

### Community 38 - "tasks"
Cohesion: 0.12
Nodes (16): dependsOn, outputs, cache, cache, persistent, dependsOn, $schema, tasks (+8 more)

### Community 39 - "IEmailOutboxRepository"
Cohesion: 0.07
Nodes (9): EmailMessage, EmailOutboxRecord, IEmailOutboxRepository, EmailQueueService, InMemoryEmailOutbox, RecordingMailer, StoredEmail, RecordingEmailQueue (+1 more)

### Community 40 - "GameGateway"
Cohesion: 0.07
Nodes (7): PresenceService, ChessMoveInputDto, GameIdDto, MakeMoveDto, GameGateway, setup(), RedisService

### Community 41 - "use-logout.ts"
Cohesion: 0.42
Nodes (5): logout(), useLogout(), useLogoutAll(), LogoutAllButton(), LogoutButton()

### Community 42 - "IUserRepository"
Cohesion: 0.10
Nodes (6): AuthResult, AuthTokens, RequestMeta, IEmailTokenRepository, AuthService, IUserRepository

### Community 43 - "GameId"
Cohesion: 0.10
Nodes (11): GameId, GAME_CLIENT, ROOM_REPOSITORY, GameClientGameOptions, IGameClient, StartGameResult, FakeGameClient, RoomCreationOptions (+3 more)

### Community 44 - "GameView.tsx"
Cohesion: 0.11
Nodes (23): formatClock(), isLegalMove(), kingSquare(), legalTargets(), parseBoard(), PIECE_GLYPH, pieceAt(), remainingMs() (+15 more)

### Community 45 - "captureElementToBlob"
Cohesion: 0.09
Nodes (26): averageRgb01(), captureAndEmit(), captureChromeNodes(), captureElementFromRenderedAncestor(), captureElementToBlob(), checkpointPayload(), compileShader(), cssColorToRgb01() (+18 more)

### Community 46 - "auth.service.spec.ts"
Cohesion: 0.14
Nodes (7): EmailTokenKind, EmailTokenRecord, FakeJwtService, InMemoryEmailTokenRepository, makeUser(), prehash(), PrismaEmailTokenRepository

### Community 47 - "initPageChat"
Cohesion: 0.08
Nodes (56): agentHasWorkInFlight(), armPageChatForTyping(), attachSteerFocusDebug(), attachSteerFocusGuard(), buildSteerProcessingDots(), buildSteerQueueHint(), clearSteerAwaitTimer(), clearSteerFocusRecoverTimer() (+48 more)

### Community 49 - "actOnAgentTarget"
Cohesion: 0.26
Nodes (18): actOnAgentTarget(), agentTargetBusyReason(), agentTargetOverlayGone(), agentTargetTaken(), claimAgentTarget(), claimAndActOnAgentTarget(), declineAgentTargetBusy(), declineAgentTargetUnresolvable() (+10 more)

### Community 50 - "game.service.ts"
Cohesion: 0.16
Nodes (10): GAME_REPOSITORY, MOVE_LOCK_TTL_MS, FakeGameRepository, setup(), started(), perft(), PresenceRecord, IGameRepository (+2 more)

### Community 51 - "TimeControl"
Cohesion: 0.13
Nodes (3): timeControl(), TimeControl, PrismaGameRepository

### Community 52 - "history.controller.ts"
Cohesion: 0.18
Nodes (3): @nestjs/swagger@^12.0.5, ImportPgnDto, @nestjs/swagger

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
Cohesion: 0.08
Nodes (12): MAX_INCREMENT_SECONDS, MAX_OBSERVERS, MAX_TIME_CONTROL_MINUTES, MIN_TIME_CONTROL_MINUTES, ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH, ROOM_TTL_MS, PlayerJoinedRoomEvent (+4 more)

### Community 58 - "setLiveState"
Cohesion: 0.10
Nodes (65): abortSvelteComponentInjection(), applyEditing(), applyLiveBarPreference(), beginNewLiveConfiguration(), cancelEditing(), cancelEditingToPicking(), cancelInsertConfigure(), cleanup() (+57 more)

### Community 59 - "Player"
Cohesion: 0.13
Nodes (7): agedGame(), staleGame(), GameCreationOptions, started(), Player, startedGame(), started()

### Community 60 - "HistoryRecord"
Cohesion: 0.12
Nodes (6): HistoryPage, FakeRepository, PgnImportResult, HistoryRecord, IHistoryRepository, PrismaHistoryRepository

### Community 61 - "server/package.json"
Cohesion: 0.14
Nodes (13): chess.js@^1.0.0-beta.9, @nestjs/passport@^12.0.0, @nestjs/platform-express@^11.0.11, rxjs@^7.8.2, @types/express@^5.0.0, chess.js, name, private (+5 more)

### Community 62 - "nest-cli.json"
Cohesion: 0.22
Nodes (8): collection, compilerOptions, deleteOutDir, plugins, tsConfigPath, entryFile, $schema, sourceRoot

### Community 63 - "Room"
Cohesion: 0.11
Nodes (3): UserId, JoinRoomResult, Room

### Community 64 - "allowBuilds"
Cohesion: 0.22
Nodes (8): allowBuilds, esbuild, @parcel/watcher, prisma, @prisma/client, @prisma/engines, @scarf/scarf, packages

### Community 65 - "history.presenter.ts"
Cohesion: 0.18
Nodes (4): gameResult(), viewerColor(), classifyCategory(), HistoryPresenter

### Community 66 - "scheduleAcceptCleanup"
Cohesion: 0.11
Nodes (29): acceptedDomAlreadyClean(), applyOriginalAttrsToSvelteAnchor(), clearHandledWrapperReloadStamp(), commitAcceptedSvelteComponentToDom(), commitAcceptedVariantToDom(), componentModuleCandidates(), cyclingCounterText(), cyclingShownVariant() (+21 more)

### Community 67 - "createLiveBrowserDomHelpers"
Cohesion: 0.16
Nodes (15): createLiveBrowserDomHelpers(), activeElementDeep(), cloneWithoutChrome(), copyTextViaSelection(), cssId(), liveUiRoot(), makeFrozenAnchor(), raiseHitModal() (+7 more)

### Community 68 - "createLiveBrowserSessionState"
Cohesion: 0.19
Nodes (17): createLiveBrowserSessionState(), clearHandled(), clearScrollY(), clearSession(), isHandled(), loadSession(), markHandled(), nextCheckpointRevision() (+9 more)

### Community 74 - "room.controller.ts"
Cohesion: 0.21
Nodes (3): CreateRoomDto, JoinRoomDto, RoomPresenter

### Community 75 - "enableInlineEdit"
Cohesion: 0.22
Nodes (10): collectEditableTextRows(), visit(), own(), pickable(), stopFocusOutIntoChrome(), enableInlineEdit(), layoutFlowChildren(), onInlineInput() (+2 more)

### Community 76 - "react"
Cohesion: 0.17
Nodes (10): dependencies, react@^19.0.0, react-dom@^19.0.0, react-router-dom@^7.18.5, socket.io-client@^4.8.4, @tanstack/react-query@^5.107.1, AlertProps, FieldProps (+2 more)

### Community 77 - "pgn.ts"
Cohesion: 0.29
Nodes (7): escapeTag(), formatClock(), PgnNames, resultTag(), TERMINATION, toPgn(), wrapMovetext()

### Community 82 - "live-browser-ignores.js"
Cohesion: 0.52
Nodes (6): globToRegex(), matchesScope(), normalizeIgnoreRule(), normalizeIgnoreValue(), pageCandidates(), resolveDetectIgnores()

### Community 83 - "use-game.ts"
Cohesion: 0.19
Nodes (9): createGameSocket(), gameKey(), useGame(), errorText(), RoomActions(), RoomActionsProps, errorText(), RoomDetailPage() (+1 more)

### Community 85 - "@nestjs/common"
Cohesion: 0.10
Nodes (7): @nestjs/schedule@^6.1.3, AppController, AppModule, AppService, HistoryModule, SharedModule, @nestjs/schedule

### Community 88 - "monolith-user.client.ts"
Cohesion: 0.16
Nodes (5): HISTORY_REPOSITORY, USER_CLIENT, FakeUsers, IUserClient, MonolithUserClient

## Knowledge Gaps
- **20 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@nestjs/common` connect `@nestjs/common` to `auth.controller.ts`, `auth.constants.ts`, `dependencies`, `IEmailOutboxRepository`, `game/domain/index.ts`, `IDomainEvent`, `room.controller.ts`, `GameId`, `auth.service.spec.ts`, `game.service.ts`, `history.controller.ts`, `@nestjs/common`, `packages_shared_dist_index`, `monolith-user.client.ts`, `token.service.ts`, `server/package.json`?**
  _High betweenness centrality (0.134) - this node is a cross-community bridge._
- **Should `auth.controller.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08235294117647059 - nodes in this community are weakly interconnected._
- **Why does `Game` connect `Game` to `game/domain/index.ts`, `IDomainEvent`, `GameGateway`, `GameId`, `game.service.ts`, `TimeControl`, `packages_shared_dist_index`, `Move`, `Player`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Should `apiRequest` be split into smaller, more focused modules?**
  _Cohesion score 0.10570824524312897 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `i18n/index.ts`, `GameView.tsx`, `RegisterForm.tsx`, `use-game.ts`, `client/package.json`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Should `scripts` be split into smaller, more focused modules?**
  _Cohesion score 0.06312292358803986 - nodes in this community are weakly interconnected._
- **Should `auth.constants.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11260504201680673 - nodes in this community are weakly interconnected._