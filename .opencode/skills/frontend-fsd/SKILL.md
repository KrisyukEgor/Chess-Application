---
name: frontend-fsd
description: >-
  Собирает React-клиент Chess Application упрощенным FSD и ведёт серверное
  состояние через TanStack Query, клиентское через Zustand, формы через React
  Hook Form. Use when editing apps/client, adding a page, a form, a board, or
  when the user mentions frontend, React, FSD, React Query, Zustand, or React
  Hook Form.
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

## Состояние

- Данные с сервера — TanStack Query: комнаты, пользователь, партия. Ключ — массив `['rooms']`, `['room', id]`, `['game', id]`. После мутации инвалидировать этот ключ, копию в стор не класть.
- Zustand — только то, чего нет на сервере: выбранная клетка, ориентация доски, открытая модалка. Один маленький стор на фичу, не глобальный `useStore` на всё приложение.
- Формы — React Hook Form. Разметку полей и `handleSubmit` держать в фиче. Схема валидации второй библиотекой не нужна, пока хватает правил RHF.
- Живая партия идёт по Socket.IO (`WS_EVENTS` из `@chess/shared`). Событие `game:state` пишет ответ в кэш Query `['game', id]`. Ход не хранить отдельно в Zustand.

## API

Общий `fetch` — `shared/api`. База в dev — тот же origin: Vite уже проксирует `/api`. Новый запрос к `/auth`, `/rooms`, `/games` добавлять в proxy Vite тем же правилом, иначе из браузера его не будет.

Access-токен слать в `Authorization`. Refresh остаётся cookie, `credentials: 'include'`.

Провайдер `QueryClient` один, в `app/`.
