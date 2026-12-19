---
name: frontend-fsd
description: >-
  Собирает React-клиент Chess Application упрощенным FSD и ведёт серверное
  состояние через TanStack Query, клиентское через Zustand, формы через React
  Hook Form. Use when editing apps/client, creating or editing a React component
  or hook, adding a page, a form, a board, or when the user mentions frontend,
  React, FSD, React Query, Zustand, or React Hook Form.
---

# Frontend

Клиент — `apps/client` (React 19, Vite). Контракты только из `@chess/shared`. Свой дубль `GameStateDto` / `RoomDto` не писать.

Библиотеки, когда первый экран их реально вызывает: `@tanstack/react-query`, `zustand`, `react-hook-form`, `react-router-dom`. Другой стейт-менеджер, UI-kit и axios не добавлять.

## Слои

Корень `apps/client/src/`. Слайс наружу открывается через `index.ts`. Внутрь слайса (`ui/`, `model/`, `api/`) импортирует только он сам.

```
src/
  app/        провайдеры, роутер, глобальные стили
  pages/      один url — одна страница, только сборка
  features/   действие пользователя (login, create-room, make-move)
  entities/   user, room, game: запрос и тип
  shared/     api-клиент, ui, утилиты без домена
```

Импорт только вниз: `pages` → `features` → `entities` → `shared`. `app` может собирать страницы и провайдеры.

- Фича не импортирует другую фичу.
- Сущность не импортирует фичу и другую сущность.
- `shared` не импортирует верхние слои.
- Страница не вызывает `fetch` и не держит форму. Это фича или сущность.

`widgets` и `processes` не заводить.

## Структура папок

```
src/
  app/                     App.tsx, router.tsx, guards/, layouts/ — без корневого index.ts
  pages/<slice>/           index.ts, ui/<Page>.tsx
  features/<slice>/        index.ts, model/, ui/
  entities/<entity>/       index.ts, api/, model/
  shared/api/index.ts
  shared/i18n/index.ts
  shared/lib/index.ts
  shared/ui/index.ts
```

- Публичный API слайса — только его корневой `index.ts`.
- Внутренние `api/`, `model/`, `ui/` баррелей не требуют: импортирует их только сам слайс.
- `app` — точка сборки, снизу его не импортируют; `main.tsx` может брать `@/app/App`.
- `shared/<segment>` открывается своим `index.ts`; `locales/` — данные, баррель ему не нужен.
- Пустых каталогов не держать.

### Группировка файлов

- 2–7 связанных файлов держи в одной папке. Подпапка на один файл не нужна.
- Если в `ui/`, `model/` или `shared/<segment>/` больше 7 файлов без `index.ts`, сгруппируй по смыслу: `form/`, `feedback/`, `theme/`, `session/`.
- Группа называется ответственностью, а не `common/`, `utils/` или `helpers/`.
- У новой подпапки свой `index.ts`; родительский баррель экспортирует её, публичный API слайса не меняется.
- Тесты и сторибуки (если появятся) остаются рядом с кодом.

Пример разросшегося `shared/ui/`:

```
shared/ui/
  form/
    Field.tsx
    index.ts
  feedback/
    Alert.tsx
    PageLoader.tsx
    index.ts
  theme/
    ThemeToggle.tsx
    LanguageToggle.tsx
    index.ts
  AuthCard.tsx
  index.ts
```

После каждого запроса сверяй дерево, а не только изменённые файлы:

```bash
find apps/client/src -type f | sort
```

## Состояние

- Данные с сервера — TanStack Query: комнаты, пользователь, партия. Ключ — массив `['rooms']`, `['room', id]`, `['game', id]`. После мутации инвалидировать этот ключ, копию в стор не класть.
- Zustand — только то, чего нет на сервере: выбранная клетка, ориентация доски, открытая модалка. Один маленький стор на фичу, не глобальный `useStore` на всё приложение.
- Формы — React Hook Form. Разметку полей и `handleSubmit` держать в фиче. Схема валидации второй библиотекой не нужна, пока хватает правил RHF.
- Живая партия идёт по Socket.IO: `entities/game/api/socket.ts` подключается к namespace `/game`, передаёт access-токен в `auth` и при `VITE_MOCK=true` отдаёт локальный mock-сокет. Имена событий и payload-типы — только из `WS_EVENTS`/DTO `@chess/shared`.
- Подключение, `game:join` с последним `lastPly`, `game:ping` раз в 5 секунд, `game:state`, `game:error` и отключение при unmount живут в `entities/game/model/use-game.ts`; `game:state` пишет полное состояние в Query-кэш `['game', id]`, ход не хранить отдельно в Zustand.

## API

Общий `fetch` — `shared/api`. База в dev — тот же origin: Vite уже проксирует `/api`. Новый запрос к `/auth`, `/rooms`, `/games` добавлять в proxy Vite тем же правилом, иначе из браузера его не будет.

Access-токен слать в `Authorization`. Refresh остаётся cookie, `credentials: 'include'`.

Провайдер `QueryClient` один, в `app/`.

## Стили

Локальные стили новых слайсов и страниц — в `*.module.css` рядом с компонентом (`ui/<Name>.module.css`). Глобальные `:root`-токены, reset и базовые примитивы (`.button`, `.field__input`, `.alert`, `.badge`) остаются в `index.css`. Источник палитры и типографики — `DESIGN.md`; значения токенов в компонентах не дублируются. Старые глобальные классы переносим в модули только при переписывании компонента.

## Чистота кода и UI/UX

После написания кода проверь и исправь в том же слайсе:

- **Декомпозиция:** компонент длиннее ~150–180 строк или с несколькими независимыми зонами разбей на `ui/<Zone>.tsx`; таймеры, эффекты и сложные формы вынеси в `model/use-*.ts`. В `ui/` оставь только рендер.
- **Переиспользование:** перед новым UI-элементом, хелпером или хуком проверь `shared/ui`, `shared/lib`, `entities/*/ui`. Паттерн нужен в двух местах — используй существующий или вынеси в `shared/`, не дублируй.
- **Плоский JSX:** замени вложенные тернарники ранними возвратами или короткими хелперами; пользовательские строки бери только из `shared/i18n`.
- **Состояния:** каждый блок с запросом явно обрабатывает `loading`, `error` (с повтором) и `empty`.
- **Структура:** сверь всё дерево `apps/client/src`, направления импортов FSD, баррели `index.ts` и лимит 7 файлов в каталоге без индекса. Полный чек-лист — в `changes-log`.

Детали: `DESIGN.md`, `ui-system-and-a11y`, `frontend-perf-guard`.
