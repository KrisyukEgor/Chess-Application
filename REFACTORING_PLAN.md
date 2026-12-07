# 20 важных улучшений структуры и качества кода (`apps/client`)

## Архитектура, бандл и надёжность (`app/`, `shared/`)
1. **Code Splitting (`React.lazy` + `Suspense`)** в `app/router.tsx` — убрать синхронный импорт всех 18 страниц (сейчас бандл 613 kB > 500 kB).
2. **Глобальный `ErrorBoundary`** в `app/App.tsx` — перехват ошибок рендера с кнопкой перезагрузки вместо белого экрана.
3. **Запрет хардкода текстов в `shared/api/http.ts`** — заменить русские строки ошибок на ключи из `shared/i18n`.
4. **Безопасная обёртка `storage.ts`** в `shared/lib/` — единый `try/catch` для `localStorage` (тема, локаль).
5. **Поддержка `AbortSignal` в `apiRequest`** — передача `signal` из TanStack Query для отмены устаревших запросов.
6. **Строгие ESLint-границы FSD** — автоматическая проверка запрета импортов вверх и между фичами/сущностями.

## Переиспользуемые компоненты и хуки (`shared/ui/`, `shared/lib/`)
7. **Хук `useDismissable`** в `shared/lib/` — убрать дублирование закрытия по клику вне и `Escape` в `PrivateLayout.tsx` и `BurgerMenu.tsx`.
8. **Хук `useDebounce`** в `shared/lib/` — для поиска в `AdminPanel` и `FriendsPanel` без лишних запросов на каждый символ.
9. **Единые `EmptyState` и `ErrorState`** в `shared/ui/` — заменить локальные `ZoneError` и разрозненные заглушки.
10. **Единый `ConfirmBanner`** в `shared/ui/` — переиспользовать для подтверждений в `AdminPanel`, `GameView` и `ProfilePanel`.

## Декомпозиция и состояние (`features/`, `entities/`)
11. **Разгрузить `GameView.tsx` (528 строк)** — вынести часы/звуки в `model/use-game-ui.ts`, а панель действий и модалку превращения в `ui/`.
12. **Добавить `WS_EVENTS.GAME.ABORT`** в `GameView.tsx` — синхронизировать отмену партии до первых ходов с `game.gateway.ts`.
13. **Оптимизировать ререндеры доски (`Board.tsx`)** — изолировать тикающие часы (`200ms`) от сетки 64 клеток (`React.memo`).
14. **Разгрузить `AdminPanel.tsx` (400+ строк)** — вынести `UsersTab`, `AuditTab` и `SettingsCard` в отдельные файлы `features/admin/ui/`.
15. **Фабрика `queryKeys`** в `entities/*/model/` — единые ключи TanStack Query вместо разрозненных массивов строк.
16. **Плоский JSX** — убрать вложенные тернарники в разметке (ранние возвраты и короткие хелперы).

## Стили и доступность (`index.css`, `*.module.css`, a11y)
17. **Очистить мёртвый CSS в `index.css`** — удалить неиспользуемые `.admin-ledger*`, `.auth-card--invitation/letter`, `[data-mode=...]`.
18. **Локальные стили в `*.module.css`** — переводить переписываемые фичи на CSS Modules, оставляя в `index.css` только токены и примитивы.
19. **`aria-live="polite"` в `GameView`** — озвучивание шаха, мата, ничьей и ошибок для скринридеров.
20. **Управление фокусом в модалках** — закрытие по `Escape` и возврат фокуса на триггер (модалка превращения пешки и подтверждения).

---

## 20 вещей для переиспользования (`shared/` и `entities/`)
1. `Button` (`shared/ui`) — варианты `primary | ghost | danger`, размеры `sm | md | lg`, состояние `loading`.
2. `Card` (`shared/ui`) — единая поверхность `var(--surface)`, граница, радиус `12px`.
3. `StatusBadge` (`shared/ui`) — бейджи статусов (онлайн, верифицирован, активен/заблокирован, победа/поражение).
4. `Tabs` (`shared/ui`) — сегментированные табы с `role="tablist"` (`AdminPanel`, `FriendsPanel`).
5. `Pagination` (`shared/ui`) — единый пейджер (`AdminPanel`, `HistoryList`, `NotificationsPanel`).
6. `SkeletonRows` (`shared/ui`) — вместо дублирования `.skeleton-row` в `AdminPanel`, `LoginPage` и списках.
7. `Modal` (`shared/ui`) — оверлей, закрытие по `Escape`, возврат фокуса.
8. `Dropdown` (`shared/ui`) — на базе `useDismissable` (`PrivateLayout`, `BurgerMenu`).
9. `CopyButton` (`shared/ui`) — копирование с откликом (`room.code`, PGN).
10. `SearchInput` (`shared/ui`) — инпут с кнопкой очистки и встроенным `useDebounce`.
11. `SelectField` (`shared/ui`) — обёртка над `<select>` с `label` и ошибкой.
12. `Toast` / `InlineAlert` (`shared/ui`) — автоскрытие успешных сообщений («Сохранено»).
13. `TimeControlBadge` (`entities/room`) — форматирование `5 + 3` и категории (`bullet/blitz/rapid`).
14. `PlayerBadge` (`entities/user`) — ник, роль/рейтинг, страна в списках и над доской.
15. `useClipboard` (`shared/lib`) — состояние `copied` с таймером сброса.
16. `usePagination` (`shared/lib`) — `page`, `next`, `prev`, сброс при смене фильтра.
17. `useDocumentTitle` (`shared/lib`) — динамический `<title>` для страниц.
18. `useMediaQuery` (`shared/lib`) — единые брейкпоинты в JS без дублирования.
19. `formatDate` / `formatRelativeTime` (`shared/lib/date.ts`) — для `History`, `Audit`, `Notifications`, `Sessions`.
20. `buildQueryString` (`shared/api`) — убрать дублирование `URLSearchParams` в `admin.ts` и `history.ts`.

---

## 20 вещей для декомпозиции (`features/` и `pages/`)
1. `GameView` → `PlayerBar` (плашка игрока с часами и захваченными фигурами).
2. `GameView` → `MoveList` (2 колонки ходов, автоскролл, SAN/UCI).
3. `GameView` → `GameControls` (переворот доски, ничья, `ABORT`, сдача).
4. `GameView` → `PromotionModal` (выбор фигуры превращения).
5. `GameView` → `useGameClocks` (интервал `200ms` + расчёт времени с RTT).
6. `GameView` → `useGameSounds` (звуки хода, взятия, шаха, финала).
7. `Board` → `BoardSquare` (отдельная клетка с `React.memo`).
8. `AdminPanel` → `AdminStatsBar` (4 KPI-карточки + выбор периода).
9. `AdminPanel` → `AdminUsersTab` (поиск, фильтр, таблица, пейджер).
10. `AdminPanel` → `AdminAuditTab` (таблица аудита).
11. `AdminPanel` → `AdminSettingsCard` (форма настроек системы).
12. `FriendsPanel` → `FriendSearch` (поиск и отправка заявки).
13. `FriendsPanel` → `FriendRequestsList` (входящие/исходящие заявки и приглашения).
14. `FriendsPanel` → `FriendsList` (список друзей + совместные партии).
15. `HistoryList` → `HistoryFilters` (фильтры по результату, цвету, дате, сопернику).
16. `HistoryList` → `HistoryPgnActions` (экспорт и импорт PGN).
17. `ProfilePanel` → `ProfileEditForm` (био, страна).
18. `ProfilePanel` → `DeleteAccountSection` (удаление аккаунта с паролем).
19. `RoomDetailPage` → `RoomWaitingView` (экран ожидания до старта партии).
20. `PrivateLayout` → `AccountMenu` (кнопка профиля и выпадающее меню).

---

## Дополнительно (инфраструктура качества)
1. **Единый объект `ROUTES`** в `shared/lib/routes.ts` — убрать разбросанные строковые пути из `router.tsx`, `nav-items.ts` и страниц.
2. **UI smoke-тесты** — добавить базовые тесты на критические сценарии (логин, вход в комнату, отображение доски) в дополнение к 23 unit-тестам.
3. **Уборка отработанных `.md`-планов** — после выполнения задач удалить временные планы (`DESIGN_PLAN.md`, `ADMIN_DESIGN_PLAN.md`, `FRONTEND_AUDIT.md`, `REFACTORING_PLAN.md`).
