# Graph Report - Chess-Application  (2026-11-29)

## Corpus Check
- 452 files · ~527,153 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 12 file(s) not represented in the graph (top: (none) 7, .cmd 1, .css 1)

## Summary
- 3908 nodes · 8870 edges · 160 communities (116 shown, 44 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 326 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a0599f4e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Room
- user/index.ts
- scripts
- auth.service.ts
- server/package.json
- react-router-dom
- @nestjs/common
- game.service.ts
- IAdminRepository
- User
- Game
- AuthService
- live-browser.js
- compilerOptions
- packages_shared_dist_index_color
- AdminController
- ProfileService
- compilerOptions
- prisma-profile.repository.ts
- apiRequest
- compilerOptions
- client/package.json
- Session
- PrismaAdminRepository
- HistoryController
- auth.module.ts
- game.aggregate.ts
- GameView.tsx
- postgres
- 20261112120000_auth_sessions/migration.sql
- FriendInvitation
- connectSSE
- pgn-import.ts
- shared/package.json
- i18n/index.ts
- modern-screenshot.umd.js
- el
- CreateInvitationDto
- tasks
- IEmailOutboxRepository
- GameService
- SessionService
- FriendRequest
- auth.controller.ts
- GameView.tsx
- friend.service.ts
- auth.service.spec.ts
- initPageChat
- NotificationsPanel.tsx
- actOnAgentTarget
- admin.service.ts
- PrismaGameRepository
- use-auth.decorator.ts
- showToast
- scripts
- compilerOptions
- use-admin.ts
- room.events.ts
- setLiveState
- HistoryService
- history.service.ts
- MakeMoveDto
- nest-cli.json
- http.ts
- allowBuilds
- main.ts
- scheduleAcceptCleanup
- createLiveBrowserDomHelpers
- createLiveBrowserSessionState
- ProfilePanel.tsx
- showToast
- history.presenter.ts
- Uuid
- src/index.ts
- apiRequest
- RawNotificationRepository
- live-browser-ignores.js
- use-game.ts
- HistoryRecord
- app.module.ts
- shared/domain/index.ts
- PrismaRoomRepository
- CurrentUser
- properties
- messages
- api/history.ts
- dependencies
- room.aggregate.ts
- PrismaUserRepository
- NotificationController
- properties
- FakeRepository
- payload
- onAnnotDown
- notification.controller.ts
- schemas
- properties
- lib/index.ts
- notification.subscriber.ts
- notification.service.ts
- FriendService
- asyncapi.yaml
- FakeRepository
- PrismaHistoryRepository
- HistoryQueryDto
- NotificationService
- at
- name
- src/index.ts
- FakeRepository
- AdminStatsQueryDto
- admin-create.mjs
- use-logout.ts
- /game
- PrismaNotificationRepository
- contract-check.mjs
- notation.ts
- acceptance-full.mjs
- AppService
- RoomCode
- GameError
- drawOffer
- 20261129130000_friends/migration.sql
- CleanupUserRepository
- 20261129150000_notifications/migration.sql
- GameId
- 20261129140000_profile_admin/migration.sql
- gameError
- gameJoin
- 20261130140000_invitations/migration.sql
- FriendSearchDto
- gamePing
- Square
- gameDrawOffer
- gamePong
- gameTakebackAccept
- moves
- RoomController
- RawAdminRepository
- PrismaEmailTokenRepository
- RawRoomRepository
- RawSessionRepository
- RawUserRepository
- RawEmailOutboxRepository
- RawHistoryRepository
- room.service.ts
- RawGameRepository
- MonolithUserDirectory
- game.repository.interface.ts
- Player

## God Nodes (most connected - your core abstractions)
1. `@nestjs/common` - 86 edges
2. `PrismaService` - 59 edges
3. `CurrentUser` - 57 edges
4. `Game` - 51 edges
5. `ru` - 47 edges
6. `FriendInvitation` - 43 edges
7. `FriendRequest` - 40 edges
8. `User` - 39 edges
9. `connectSSE()` - 38 edges
10. `Room` - 36 edges

## Surprising Connections (you probably didn't know these)
- `RoomActionsProps` --references--> `RoomDto`  [EXTRACTED]
  apps/client/src/features/room-actions/ui/RoomActions.tsx → packages/shared/src/types/chess.ts
- `useDeleteAccount()` --indirect_call--> `deleteAccount()`  [INFERRED]
  apps/client/src/features/profile/model/use-profile.ts → apps/client/src/entities/user/api/auth.ts
- `JoinRoomResult` --references--> `RoomDto`  [EXTRACTED]
  apps/client/src/entities/room/api/rooms.ts → packages/shared/src/types/chess.ts
- `useRevokeSession()` --indirect_call--> `revokeSession()`  [INFERRED]
  apps/client/src/features/sessions/model/use-sessions.ts → apps/client/src/entities/user/api/sessions.ts
- `PrivateLayout()` --calls--> `ThemeToggle()`  [EXTRACTED]
  apps/client/src/app/layouts/PrivateLayout.tsx → apps/client/src/shared/ui/ThemeToggle.tsx

## Import Cycles
- None detected.

## Communities (160 total, 44 thin omitted)

### Community 1 - "user/index.ts"
Cohesion: 0.08
Nodes (21): RequireSession(), deleteAccount(), fetchSession(), fetchSessions(), revokeSession(), sessionKey, useSession(), sessionsKey (+13 more)

### Community 2 - "scripts"
Cohesion: 0.06
Nodes (41): devDependencies, eslint@^9.21.0, eslint-config-prettier@^10.0.1, @eslint/js@^9.21.0, eslint-plugin-simple-import-sort@^12.1.1, globals@^17.14.0, prettier@^3.5.2, turbo@^2.4.4 (+33 more)

### Community 3 - "auth.service.ts"
Cohesion: 0.12
Nodes (23): ACCESS_SESSION_CACHE_MS, BCRYPT_COST, BCRYPT_PREHASH, EMAIL_BATCH_SIZE, EMAIL_MAX_ATTEMPTS, EMAIL_OUTBOX_REPOSITORY, EMAIL_POLL_INTERVAL_MS, EMAIL_RATE_PER_HOUR (+15 more)

### Community 4 - "server/package.json"
Cohesion: 0.07
Nodes (40): devDependencies, jest@^30.5.2, @nestjs/cli@^11.0.5, @nestjs/schematics@^11.0.2, nodemon@^3.1.14, prisma@^6.4.1, rimraf@^6.0.1, ts-jest@^29.4.15 (+32 more)

### Community 5 - "react-router-dom"
Cohesion: 0.07
Nodes (30): ForgotPasswordForm(), ForgotPasswordValues, useLogin(), LoginForm(), LoginFormValues, RegisterForm(), RegisterFormValues, ResetPasswordForm() (+22 more)

### Community 6 - "@nestjs/common"
Cohesion: 0.06
Nodes (20): AuditRow, CountRow, GameRow, SettingRow, UserRow, SessionRow, GameRow, UserRow (+12 more)

### Community 7 - "game.service.ts"
Cohesion: 0.05
Nodes (15): GAME_ACCESS_CLIENT, GAME_REPOSITORY, IGameAccessClient, agedGame(), FakeEventBus, FakeGameRepository, setup(), timeControl() (+7 more)

### Community 9 - "User"
Cohesion: 0.05
Nodes (13): cookieFrom(), json(), main(), prisma, request(), suffix, waitForVerificationToken(), AuthCleanupService (+5 more)

### Community 11 - "AuthService"
Cohesion: 0.13
Nodes (7): IEmailTokenRepository, EmailContent, emailTakenEmail(), passwordChangedEmail(), passwordResetEmail(), verificationEmail(), AuthService

### Community 12 - "live-browser.js"
Cohesion: 0.03
Nodes (130): absolutizeUrls(), applyGlobalBarLabelState(), applyOriginalAttrsToSvelteAnchor(), applyParamDefaults(), applyParamValue(), applySavedParamValues(), averageRgb01(), bindEditBadgeProxy() (+122 more)

### Community 13 - "compilerOptions"
Cohesion: 0.07
Nodes (25): compilerOptions, outDir, extends, include, compilerOptions, allowSyntheticDefaultImports, baseUrl, declaration (+17 more)

### Community 14 - "packages_shared_dist_index_color"
Cohesion: 0.10
Nodes (8): AdminStatsPeriodConstraint, errorsOf(), CreateRoomDto, JoinRoomDto, TimeControlInputDto, class-transformer, class-validator, @nestjs/swagger

### Community 16 - "ProfileService"
Cohesion: 0.09
Nodes (4): ProfileService, IProfileRepository, UpdateProfileDto, ProfileController

### Community 17 - "compilerOptions"
Cohesion: 0.09
Nodes (21): compilerOptions, allowImportingTsExtensions, baseUrl, isolatedModules, jsx, lib, module, moduleDetection (+13 more)

### Community 18 - "prisma-profile.repository.ts"
Cohesion: 0.08
Nodes (10): PROFILE_REPOSITORY, repository, user, ProfileUser, ProfileUserChanges, categoryOf(), CountryRow, GameRow (+2 more)

### Community 19 - "apiRequest"
Cohesion: 0.14
Nodes (25): acceptRematch(), cancelRoom(), createRoom(), getRoom(), getRoomByCode(), joinRoom(), JoinRoomResult, leaveRoom() (+17 more)

### Community 20 - "compilerOptions"
Cohesion: 0.09
Nodes (20): compilerOptions, baseUrl, outDir, paths, rootDir, extends, include, compilerOptions (+12 more)

### Community 21 - "client/package.json"
Cohesion: 0.06
Nodes (38): dependencies, chess.js@^1.4.0, @chess/shared@workspace:*, react@^19.0.0, react-dom@^19.0.0, react-hook-form@^7.92.0, react-router-dom@^7.18.5, socket.io-client@^4.8.4 (+30 more)

### Community 22 - "Session"
Cohesion: 0.08
Nodes (3): Session, SessionProps, PrismaSessionRepository

### Community 25 - "auth.module.ts"
Cohesion: 0.06
Nodes (11): @nestjs/jwt@^12.0.3, AuthModule, ConsoleMailer, createMailer(), SmtpMailer, MailConfig, appConfig, AppConfig (+3 more)

### Community 26 - "game.aggregate.ts"
Cohesion: 0.06
Nodes (21): [id], prisma, FriendInvitationProps, GameCreationOptions, GameProps, MoveOutcome, AUTO_ABORT_MS, MAX_RTT_COMPENSATION_MS (+13 more)

### Community 27 - "GameView.tsx"
Cohesion: 0.09
Nodes (28): ChessMoveDto, Color, DrawReason, GameErrorDto, GameStateDto, GameStatus, JoinRoomDto, MoveDto (+20 more)

### Community 28 - "postgres"
Cohesion: 0.08
Nodes (23): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, interval, retries, test, timeout, container_name (+15 more)

### Community 29 - "20261112120000_auth_sessions/migration.sql"
Cohesion: 0.15
Nodes (18): "games", "rooms", rooms_game_id_key, "users", users_email_key, users_username_key, "email_outbox", email_outbox_next_attempt_at_idx (+10 more)

### Community 30 - "FriendInvitation"
Cohesion: 0.07
Nodes (3): FriendInvitation, InvitationDirection, RawFriendRepository

### Community 31 - "connectSSE"
Cohesion: 0.04
Nodes (105): abortSvelteComponentInjection(), applyPlaceholderSizingStyles(), applySavedSessionMeta(), captureAndEmit(), checkpointPayload(), clampVariantIndex(), clearHandled(), closedClipPath() (+97 more)

### Community 32 - "pgn-import.ts"
Cohesion: 0.19
Nodes (12): perft(), parseClock(), parseDate(), parseGame(), parsePgn(), parseTags(), parseWinner(), PgnImportError (+4 more)

### Community 33 - "shared/package.json"
Cohesion: 0.15
Nodes (14): devDependencies, rimraf@^6.0.1, typescript@^5.8.2, rimraf, typescript, main, name, private (+6 more)

### Community 34 - "i18n/index.ts"
Cohesion: 0.07
Nodes (23): PrivateLayout(), headerNavItems(), NavItem, privateNavItems(), publicNavItems(), BurgerMenu(), HeaderNav(), NotificationBell() (+15 more)

### Community 35 - "modern-screenshot.umd.js"
Cohesion: 0.09
Nodes (53): ae(), be(), bt(), Ce(), Ct(), de(), dt(), _e() (+45 more)

### Community 36 - "el"
Cohesion: 0.06
Nodes (65): actionLabel(), applyConfigureBarChrome(), barPaletteForTheme(), bindConfigureCountPillTooltip(), bindConfigureInlineControlHover(), bindConfigureModifierPillHover(), buildConfigureActionControl(), buildConfigureCountControl() (+57 more)

### Community 38 - "tasks"
Cohesion: 0.12
Nodes (16): dependsOn, outputs, cache, cache, persistent, dependsOn, $schema, tasks (+8 more)

### Community 39 - "IEmailOutboxRepository"
Cohesion: 0.07
Nodes (9): EmailMessage, EmailOutboxRecord, IEmailOutboxRepository, IMailer, EmailQueueService, InMemoryEmailOutbox, RecordingMailer, StoredEmail (+1 more)

### Community 40 - "GameService"
Cohesion: 0.05
Nodes (10): GameService, started(), MoveTiming, GameGateway, setup(), RoomService, AggregateRoot, DomainEvent (+2 more)

### Community 41 - "SessionService"
Cohesion: 0.10
Nodes (9): AccessPayload, AuthResult, AuthTokens, RefreshPayload, RefreshResult, RequestMeta, SessionService, TokenService (+1 more)

### Community 42 - "FriendRequest"
Cohesion: 0.07
Nodes (3): FriendRequest, FriendRequestProps, PrismaFriendRepository

### Community 43 - "auth.controller.ts"
Cohesion: 0.06
Nodes (15): PASSWORD_REGEX, REFRESH_COOKIE_NAME, REFRESH_TTL_MS, USERNAME_REGEX, AuthController, AuthCookies, cookieOptions(), AuthPresenter (+7 more)

### Community 44 - "GameView.tsx"
Cohesion: 0.16
Nodes (16): asTurn(), decidePremove(), isPremovePlayable(), Premove, PremoveDecision, premoveTargets(), PromotionPiece, usePremove() (+8 more)

### Community 45 - "friend.service.ts"
Cohesion: 0.07
Nodes (18): FRIEND_REPOSITORY, HISTORY_CLIENT, ROOM_CLIENT, USER_DIRECTORY, eventBus, history, rooms, users (+10 more)

### Community 46 - "auth.service.spec.ts"
Cohesion: 0.05
Nodes (11): bcryptjs@^3.0.3, FakeJwtService, InMemoryEmailTokenRepository, InMemorySessionRepository, InMemoryUserRepository, makeUser(), prehash(), RecordingEmailQueue (+3 more)

### Community 47 - "initPageChat"
Cohesion: 0.08
Nodes (52): armPageChatForTyping(), attachSteerFocusDebug(), attachSteerFocusGuard(), buildSteerProcessingDots(), buildSteerQueueHint(), clearSteerAwaitTimer(), clearSteerFocusRecoverTimer(), collapsePageChat() (+44 more)

### Community 48 - "NotificationsPanel.tsx"
Cohesion: 0.13
Nodes (20): getNotifications(), getNotificationSettings(), getUnreadCount(), markAllRead(), markRead(), removeNotification(), updateNotificationSettings(), useNotificationActions() (+12 more)

### Community 49 - "actOnAgentTarget"
Cohesion: 0.18
Nodes (23): actOnAgentTarget(), agentTargetBusyReason(), agentTargetOverlayGone(), agentTargetTaken(), buildPlaceholderResizeHandles(), claimAgentTarget(), claimAndActOnAgentTarget(), cursorForPlaceholderEdge() (+15 more)

### Community 50 - "admin.service.ts"
Cohesion: 0.21
Nodes (4): SETTING_LIMITS, eventBus, ADMIN_REPOSITORY, AdminUserFilter

### Community 51 - "PrismaGameRepository"
Cohesion: 0.20
Nodes (4): DrawOffer, TakebackRequest, PrismaGameRepository, playE4()

### Community 52 - "use-auth.decorator.ts"
Cohesion: 0.19
Nodes (5): @nestjs/websockets@^11.0.11, UseWsAuth(), HttpAuthGuard, WsAuthGuard, @nestjs/websockets

### Community 53 - "showToast"
Cohesion: 0.08
Nodes (46): agentHasWorkInFlight(), agentStatusText(), brandMarkSvg(), clearStoredManualApplyState(), ensureAgentPollTooltip(), ensureSpinKeyframes(), fetchAgentPollingStatus(), fetchPendingCount() (+38 more)

### Community 54 - "scripts"
Cohesion: 0.12
Nodes (16): scripts, admin:create, admin:disable, build, check:auth, check:contracts, check:e2e, clean (+8 more)

### Community 55 - "compilerOptions"
Cohesion: 0.18
Nodes (10): compilerOptions, allowSyntheticDefaultImports, composite, module, moduleResolution, noEmit, skipLibCheck, strict (+2 more)

### Community 56 - "use-admin.ts"
Cohesion: 0.13
Nodes (21): AdminListParams, AdminStatsParams, blockUser(), forceLogout(), getAdminStats(), getAudit(), getSettings(), listAdminUsers() (+13 more)

### Community 57 - "room.events.ts"
Cohesion: 0.15
Nodes (6): PlayerJoinedRoomEvent, PlayerLeftRoomEvent, RematchAcceptedEvent, RematchRequestedEvent, RoomCreatedEvent, RoomGameStartedEvent

### Community 58 - "setLiveState"
Cohesion: 0.08
Nodes (73): applyLiveBarPreference(), beginNewLiveConfiguration(), cancelEditing(), cancelEditingToPicking(), cancelInsertConfigure(), cleanup(), cleanupAcceptedSession(), clearAnnotations() (+65 more)

### Community 59 - "HistoryService"
Cohesion: 0.16
Nodes (4): HistoryService, FakeUsers, HistoryFilters, IUserClient

### Community 60 - "history.service.ts"
Cohesion: 0.15
Nodes (11): HISTORY_REPOSITORY, USER_CLIENT, HistoryPage, escapeTag(), formatClock(), PgnImportResult, PgnNames, resultTag() (+3 more)

### Community 61 - "MakeMoveDto"
Cohesion: 0.14
Nodes (4): ChessMoveInputDto, GameIdDto, MakeMoveDto, PingDto

### Community 62 - "nest-cli.json"
Cohesion: 0.22
Nodes (8): collection, compilerOptions, deleteOutDir, plugins, tsConfigPath, entryFile, $schema, sourceRoot

### Community 63 - "http.ts"
Cohesion: 0.13
Nodes (12): CreateRoomForm(), FormValues, FormValues, JoinRoomForm(), RoomPage(), ApiError, apiRequestText(), parseError() (+4 more)

### Community 64 - "allowBuilds"
Cohesion: 0.22
Nodes (8): allowBuilds, esbuild, @parcel/watcher, prisma, @prisma/client, @prisma/engines, @scarf/scarf, packages

### Community 65 - "main.ts"
Cohesion: 0.13
Nodes (8): cookie-parser@^1.4.7, @nestjs/core@^11.0.11, AppModule, bootstrap(), AllExceptionsFilter, SocketAdapter, cookie-parser, @nestjs/core

### Community 66 - "scheduleAcceptCleanup"
Cohesion: 0.18
Nodes (17): acceptedDomAlreadyClean(), clearHandledWrapperReloadStamp(), commitAcceptedSvelteComponentToDom(), commitAcceptedVariantToDom(), deferredRecoverySuperseded(), ensureAcceptedDomClean(), findAcceptedRuntimeWrappers(), handledWrapperReloadKey() (+9 more)

### Community 67 - "createLiveBrowserDomHelpers"
Cohesion: 0.16
Nodes (15): createLiveBrowserDomHelpers(), activeElementDeep(), cloneWithoutChrome(), copyTextViaSelection(), cssId(), liveUiRoot(), makeFrozenAnchor(), raiseHitModal() (+7 more)

### Community 68 - "createLiveBrowserSessionState"
Cohesion: 0.19
Nodes (17): createLiveBrowserSessionState(), clearHandled(), clearScrollY(), clearSession(), isHandled(), loadSession(), markHandled(), nextCheckpointRevision() (+9 more)

### Community 74 - "ProfilePanel.tsx"
Cohesion: 0.12
Nodes (18): getCountries(), getMyProfile(), getPublicProfile(), updateProfile(), useCountries(), useDeleteAccount(), useMyProfile(), usePublicProfile() (+10 more)

### Community 75 - "showToast"
Cohesion: 0.05
Nodes (60): abandonForeignSession(), abandonSupersededGo(), addManualContextText(), applyEditing(), buildLocatorForLeaf(), canRestoreManualEditElement(), collectEditableTextRows(), visit() (+52 more)

### Community 76 - "history.presenter.ts"
Cohesion: 0.21
Nodes (4): gameResult(), viewerColor(), classifyCategory(), HistoryPresenter

### Community 77 - "Uuid"
Cohesion: 0.17
Nodes (3): GameId, RoomId, Uuid

### Community 78 - "src/index.ts"
Cohesion: 0.10
Nodes (15): WS_EVENTS, AdminSettingsDto, AdminStatsDto, AdminUserDto, AdminUserPageDto, AuditLogDto, NotificationDto, NotificationPageDto (+7 more)

### Community 80 - "apiRequest"
Cohesion: 0.13
Nodes (24): answerInvitation(), answerRequest(), blockFriend(), createInvitation(), CreateInvitationInput, friendGames(), listFriends(), listInvitations() (+16 more)

### Community 82 - "live-browser-ignores.js"
Cohesion: 0.52
Nodes (6): globToRegex(), matchesScope(), normalizeIgnoreRule(), normalizeIgnoreValue(), pageCandidates(), resolveDetectIgnores()

### Community 83 - "use-game.ts"
Cohesion: 0.19
Nodes (5): createGameSocket(), RttTracker, gameKey(), useGame(), socket.io-client

### Community 84 - "HistoryRecord"
Cohesion: 0.21
Nodes (3): FakeRepository, HistoryRecord, IHistoryRepository

### Community 85 - "app.module.ts"
Cohesion: 0.09
Nodes (9): @nestjs/schedule@^6.1.3, AdminModule, FriendsModule, HistoryModule, NotificationsModule, ProfileModule, RoomModule, SharedModule (+1 more)

### Community 87 - "shared/domain/index.ts"
Cohesion: 0.08
Nodes (5): FenString, Move, TimeControl, TimeControlProps, ValueObject

### Community 89 - "CurrentUser"
Cohesion: 0.17
Nodes (3): CurrentUser, RequestDirectionDto, FriendController

### Community 90 - "properties"
Cohesion: 0.08
Nodes (27): type, properties, required, type, type, $ref, properties, required (+19 more)

### Community 91 - "messages"
Cohesion: 0.09
Nodes (26): messages, name, payload, title, name, payload, title, name (+18 more)

### Community 92 - "api/history.ts"
Cohesion: 0.14
Nodes (16): exportAllPgn(), getGameHistory(), getHistory(), HistoryListParams, importPgn(), query(), gameHistoryKey(), historyKey() (+8 more)

### Community 93 - "dependencies"
Cohesion: 0.07
Nodes (27): dependencies, chess.js@^1.0.0-beta.9, @chess/shared@workspace:*, class-transformer@^0.5.1, class-validator@^0.15.1, @nestjs/common@^11.0.11, @nestjs/config@^12.0.1, @nestjs/passport@^12.0.0 (+19 more)

### Community 94 - "room.aggregate.ts"
Cohesion: 0.07
Nodes (14): FakeEventBus, FakeGameClient, FakeRoomRepository, setup(), RoomCreationOptions, RoomProps, MAX_INCREMENT_SECONDS, MAX_OBSERVERS (+6 more)

### Community 97 - "properties"
Cohesion: 0.09
Nodes (23): type, properties, format, type, type, type, type, fen (+15 more)

### Community 100 - "payload"
Cohesion: 0.10
Nodes (21): payload, at, blackTimeMs, code, fen, gameId, halfmove, id (+13 more)

### Community 101 - "onAnnotDown"
Cohesion: 0.15
Nodes (21): applyPlaceholderDimensions(), beginEditPin(), buildAnnotationsForCapture(), buildPinElement(), cancelEditingPin(), clampPlaceholderSize(), finalizeEditingPin(), initAnnotOverlay() (+13 more)

### Community 102 - "notification.controller.ts"
Cohesion: 0.14
Nodes (3): NotificationQueryDto, NotificationSettingsInputDto, notificationTypes

### Community 103 - "schemas"
Cohesion: 0.10
Nodes (20): enum, type, schemas, required, type, enum, type, enum (+12 more)

### Community 104 - "properties"
Cohesion: 0.10
Nodes (20): description, type, minimum, type, additionalProperties, properties, required, type (+12 more)

### Community 105 - "lib/index.ts"
Cohesion: 0.11
Nodes (10): App(), queryClient, PublicLayout(), router, THEME_STORAGE_KEY, applyTheme(), getInitialTheme(), saveTheme() (+2 more)

### Community 107 - "notification.subscriber.ts"
Cohesion: 0.10
Nodes (8): GameModule, GAME_CLIENT, ROOM_REPOSITORY, GameClientGameOptions, IGameClient, StartGameResult, MonolithGameClient, RoomPresenter

### Community 108 - "notification.service.ts"
Cohesion: 0.27
Nodes (6): NOTIFICATION_REPOSITORY, NOTIFICATION_TYPES, INotificationRepository, Row, NOTIFICATION_COLUMNS, Row

### Community 110 - "asyncapi.yaml"
Cohesion: 0.11
Nodes (17): asyncapi, components, description, protocol, url, method, path, summary (+9 more)

### Community 115 - "at"
Cohesion: 0.14
Nodes (14): description, format, type, additionalProperties, properties, required, type, additionalProperties (+6 more)

### Community 116 - "name"
Cohesion: 0.14
Nodes (14): name, examples, name, payload, summary, title, examples, examples (+6 more)

### Community 117 - "src/index.ts"
Cohesion: 0.17
Nodes (19): formatClock(), isLegalMove(), kingSquare(), legalTargets(), parseBoard(), PIECE_GLYPH, pieceAt(), remainingMs() (+11 more)

### Community 119 - "AdminStatsQueryDto"
Cohesion: 0.16
Nodes (5): AdminPageQueryDto, AdminSettingsDto, AdminStatsQueryDto, AdminUserQueryDto, AdminGuard

### Community 120 - "admin-create.mjs"
Cohesion: 0.25
Nodes (6): [email, username], normalized, now, password, prehash, prisma

### Community 121 - "use-logout.ts"
Cohesion: 0.36
Nodes (7): logout(), logoutAll(), clearSessionCache(), useLogout(), useLogoutAll(), LogoutAllButton(), LogoutButton()

### Community 122 - "/game"
Cohesion: 0.17
Nodes (13): channels, /game, description, publish, subscribe, oneOf, $ref, message (+5 more)

### Community 124 - "contract-check.mjs"
Cohesion: 0.18
Nodes (9): actualEvents, EVENTS_FILE, eventsSource, EXPECTED_DTOS, EXPECTED_EVENTS, fieldsOf(), interfaceBody(), missingEvents (+1 more)

### Community 125 - "notation.ts"
Cohesion: 0.27
Nodes (5): formatMove(), localizeSan(), Notation, RU_PIECES, MOVE

### Community 126 - "acceptance-full.mjs"
Cohesion: 0.33
Nodes (8): api(), createdIds, main(), ok(), registerAndLogin(), suffix, users, waitForVerificationToken()

### Community 129 - "GameError"
Cohesion: 0.20
Nodes (10): description, type, additionalProperties, properties, required, type, type, code (+2 more)

### Community 130 - "drawOffer"
Cohesion: 0.20
Nodes (10): description, properties, type, by, drawOffer, plies, takebackRequest, description (+2 more)

### Community 131 - "20261129130000_friends/migration.sql"
Cohesion: 0.36
Nodes (8): "blocks", blocks_user_id_blocked_id_key, "friend_requests", friend_requests_addressee_id_idx, friend_requests_requester_id_addressee_id_key, "friendships", friendships_friend_id_idx, friendships_user_id_friend_id_key

### Community 133 - "20261129150000_notifications/migration.sql"
Cohesion: 0.38
Nodes (5): "notification_settings", "notifications", notifications_key_key, notifications_user_id_created_at_idx, notifications_user_id_key_key

### Community 134 - "GameId"
Cohesion: 0.33
Nodes (7): additionalProperties, format, properties, required, type, gameId, GameId

### Community 135 - "20261129140000_profile_admin/migration.sql"
Cohesion: 0.40
Nodes (4): "audit_logs", "audit_no_update_delete", "countries", "system_settings"

### Community 136 - "gameError"
Cohesion: 0.33
Nodes (6): examples, name, payload, summary, title, gameError

### Community 137 - "gameJoin"
Cohesion: 0.33
Nodes (6): examples, name, payload, summary, title, gameJoin

### Community 138 - "20261130140000_invitations/migration.sql"
Cohesion: 0.70
Nodes (4): "friend_invitations", friend_invitations_invitee_id_idx, friend_invitations_inviter_id_invitee_id_key, friend_invitations_status_idx

### Community 140 - "gamePing"
Cohesion: 0.40
Nodes (5): examples, name, payload, title, gamePing

### Community 141 - "Square"
Cohesion: 0.40
Nodes (5): Square, description, example, pattern, type

### Community 142 - "gameDrawOffer"
Cohesion: 0.50
Nodes (4): name, payload, title, gameDrawOffer

### Community 143 - "gamePong"
Cohesion: 0.50
Nodes (4): name, payload, title, gamePong

### Community 144 - "gameTakebackAccept"
Cohesion: 0.50
Nodes (4): name, payload, title, gameTakebackAccept

### Community 145 - "moves"
Cohesion: 0.50
Nodes (4): $ref, items, type, moves

### Community 149 - "PrismaEmailTokenRepository"
Cohesion: 0.28
Nodes (3): EmailTokenKind, EmailTokenRecord, PrismaEmailTokenRepository

### Community 155 - "room.service.ts"
Cohesion: 0.06
Nodes (13): AdminGameTerminatedEvent, UserBlockedEvent, UserUnblockedEvent, FriendRequestAcceptedEvent, FriendRequestSentEvent, NotificationEventSubscriber, JoinRoomResult, EVENT_BUS (+5 more)

## Knowledge Gaps
- **44 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@nestjs/common` connect `@nestjs/common` to `auth.service.ts`, `server/package.json`, `game.service.ts`, `prisma-profile.repository.ts`, `RawEmailOutboxRepository`, `auth.module.ts`, `game.aggregate.ts`, `room.service.ts`, `IEmailOutboxRepository`, `auth.controller.ts`, `friend.service.ts`, `auth.service.spec.ts`, `admin.service.ts`, `use-auth.decorator.ts`, `HistoryService`, `history.service.ts`, `main.ts`, `app.module.ts`, `dependencies`, `room.aggregate.ts`, `notification.controller.ts`, `notification.subscriber.ts`, `notification.service.ts`, `HistoryQueryDto`, `AdminStatsQueryDto`, `AppService`?**
  _High betweenness centrality (0.170) - this node is a cross-community bridge._
- **Should `Room` be split into smaller, more focused modules?**
  _Cohesion score 0.06606606606606606 - nodes in this community are weakly interconnected._
- **Why does `CurrentUser` connect `CurrentUser` to `NotificationController`, `GameService`, `auth.controller.ts`, `AdminController`, `ProfileService`, `HistoryQueryDto`, `RoomController`, `use-auth.decorator.ts`, `HistoryController`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **Should `user/index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08095238095238096 - nodes in this community are weakly interconnected._
- **Why does `@prisma/client` connect `game.aggregate.ts` to `server/package.json`, `@nestjs/common`, `User`, `notification.service.ts`, `prisma-profile.repository.ts`, `admin-create.mjs`, `room.aggregate.ts`, `dependencies`, `acceptance-full.mjs`?**
  _High betweenness centrality (0.019) - this node is a cross-community bridge._
- **Should `scripts` be split into smaller, more focused modules?**
  _Cohesion score 0.06312292358803986 - nodes in this community are weakly interconnected._
- **Should `auth.service.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.12096774193548387 - nodes in this community are weakly interconnected._