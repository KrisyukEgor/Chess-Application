---
name: Chess Application
description: Тёплый «клубный стол» — сукно, дерево и латунь для комнат, партий и аутентификации.
colors:
  bg: "#ece5d7"
  surface: "#fbf8f0"
  surface-alt: "#e3d9c4"
  text: "#232920"
  muted: "#626954"
  border: "#cfc3ab"
  primary: "#205b49"
  primary-text: "#f8f4e8"
  accent: "#a97b3c"
  accent-soft: "#f2e5c8"
  board-light: "#e9ddc2"
  board-dark: "#4c7b60"
  wood: "#8a603c"
  wood-dark: "#674329"
  danger: "#a13a2f"
  danger-bg: "#f6e2dd"
  success: "#2f6b4f"
  success-bg: "#e3efe2"
  bg-dark: "#151a17"
  surface-dark: "#202720"
  surface-alt-dark: "#2a332b"
  text-dark: "#ece9da"
  muted-dark: "#a9b0a0"
  border-dark: "#3d473d"
  primary-dark: "#5fa585"
  accent-dark: "#d1a45e"
  accent-soft-dark: "#3b3223"
  board-light-dark: "#cfc2a2"
  board-dark-dark: "#35614b"
  wood-dark-theme: "#7a5336"
typography:
  body:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1rem"
    lineHeight: 1.5
  brand:
    fontWeight: 700
    fontSize: "1rem"
    letterSpacing: "0.01em"
  page-title:
    fontSize: "1.6rem"
    lineHeight: 1.2
  panel-title:
    fontSize: "1.15rem"
  clock:
    fontSize: "1.1rem"
    fontWeight: 700
rounded:
  sm: "10px"
  md: "12px"
  lg: "16px"
  pill: "999px"
  board: "6px"
spacing:
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  xxl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-text}"
    rounded: "{rounded.sm}"
    padding: "11px 16px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.text}"
    rounded: "{rounded.sm}"
    padding: "11px 16px"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.surface}"
    rounded: "{rounded.sm}"
    padding: "11px 16px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "{spacing.xl}"
  board:
    backgroundColor: "{colors.board-dark}"
    rounded: "{rounded.board}"
  notice-held:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.text}"
    rounded: "{rounded.sm}"
    padding: "{spacing.md}"
---

## Overview

**Creative North Star: «Клубный стол»**

Интерфейс — не витрина и не спортивный терминал, а стол в шахматном клубе: тёплая бумага, зелёное сукно под фигурами, деревянная рамка и латунные метки. Публичные экраны остаются центрированными и спокойными; приватные строятся вокруг карты матча. Комната и живая партия занимают одно и то же место: карточка ожидания разворачивается в доску с панелью хода, без перехода на другой маршрут.

Плотность намеренно двухуровневая: доска и часы дышат, список ходов и состояние партии — плотные и табулярные. Латунь — не декор ради декора, а язык состояния: активные часы, выбранная клетка, последний ход, висящее предложение ничьи или отмены. Тёмная тема переопределяется через `:root[data-theme='dark']`; выбор хранится в localStorage и учитывает `prefers-color-scheme`. Интерфейс локализован (RU/EN).

**Key Characteristics:**

- Сукно — только фон доски; интерфейс остаётся бумажным.
- Латунь обозначает состояние и активный выбор, а не украшение.
- Цифры времени и кода комнаты — табулярные, читаются с первого взгляда.

## Colors

Основная пара — глубокий клубный зелёный на кремовой бумаге; латунь держит состояния, красный — ошибки и угрозу королю, зелёный — успех.

### Primary

- **Клубный зелёный** (`{colors.primary}`): основные кнопки, бренд, активные ссылки; в тёмной теме светлеет (`{colors.primary-dark}`).
- **Латунь** (`{colors.accent}`): код комнаты, активные часы, выбранная клетка, подсвеченное ожидающее действие; фон бланка — `{colors.accent-soft}`.

### Neutral

- **Бумага** (`{colors.surface}`), **стянутый фон стола** (`{colors.bg}`), **папка** (`{colors.surface-alt}`): три уровня одной тёплой нейтральной гаммы.
- **Чернила** (`{colors.text}`) и **карандаш** (`{colors.muted}`): текст и вторичные подписи; на цветном фоне вторичный текст берётся из того же оттенка, а не серым.
- **Сукно** (`{colors.board-dark}`) и **светлая клетка** (`{colors.board-light}`): только доска; **дерево** (`{colors.wood}`) — её рамка.

**The Suicide-Free Surface Rule.** Текстура сукна и дерева не выходит за пределы доски: кнопки, поля и панели остаются бумажными.

## Typography

**Display / Body Font:** Inter с системным fallback — один шрифт на весь интерфейс. Иерархия строится размером, весом и межстрочным интервалом, а не сменой гарнитуры. Для фигур используется системный набор шахматных глифов; для времени и кода — табулярные цифры.

### Hierarchy

- **Page title** (700, 1.6rem, 1.2): заголовок страницы и хаба комнат.
- **Panel title** (600, 1.15rem): заголовок карточки и панели партии.
- **Body** (400, 1rem, 1.5): формы, описания, списки.
- **Label** (400, 0.875rem): подписи полей; вторичный текст — `{colors.muted}`.
- **Clock** (700, 1.1rem, tabular-nums): таймеры и код комнаты.

**The Tabular Rule.** Всё, что меняется во времени (часы, номера ходов, код), использует табулярные цифры — строки не должны «прыгать».

## Layout

Публичные экраны центрируются в `min-height: 100vh` сеткой `place-items: center`. Приватные имеют шапку и контент `.page` (`max-width: 720px`); игровые страницы используют `.page--wide` (`max-width: 1120px`). Карта матча — сетка `minmax(0, 1fr) + 340px` с зазором 24px; на ширине до 900px она становится одной колонкой, доска идёт первой, панель — под ней. Нижняя граница адаптивности — 360px; на узких экранах уменьшаются отступы и рамка доски.

## Elevation & Depth

Глубина создаётся тонкой границей и мягкой тенью со смещением (`--shadow`): `0 14px 30px rgba(52, 41, 23, 0.16)` в светлой теме и `0 14px 32px rgba(0, 0, 0, 0.4)` в тёмной. Доска отделяется деревом и внутренним тёмным ободом; карточки не вкладываются друг в друга.

## Shapes

Поля, кнопки и уведомления — `{rounded.sm}`; панели — `{rounded.md}`; карточки — `{rounded.lg}`; бейджи — `{rounded.pill}`; доска — `{rounded.board}`. Переключатель темы — окружность. Границы тонкие, скругления единообразны, жёстких офсетных теней нет.

## Components

### Buttons

- **Shape:** скругление 10px, padding 11px 16px.
- **Primary:** `{colors.primary}` / `{colors.primary-text}`; при наведении слегка светлеет, фокус — латунное кольцо.
- **Ghost:** прозрачный фон и граница `{colors.border}`.
- **Danger:** `{colors.danger}` для сдачи и ошибок.
- **Disabled:** opacity 0.55, курсор по умолчанию.

### Inputs

Фон `{colors.surface}`, граница `{colors.border}`, радиус 10px; фокус — латунное кольцо, ошибка — граница `{colors.danger}`. Код комнаты ‒ крупные табулярные символы с трекингом.

### Match card and board

Карта матча — бумажная поверхность с границей и мягкой тенью; внутри — доска на деревянной рамке и панель состояния. Клетки последнего хода получают лёгкий латунный тон, выбранная — латунный обод, шах — красный обод. Переход из ожидания в партию — один короткий переход transform (220ms, ease-out); других анимаций нет.

### Held notice

Уведомление о предложении ничьи или отмене хода имеет фон `{colors.accent-soft}` и латунную границу, остаётся видимым, пока игрок не ответит, — мигание запрещено.

## Do's and Don'ts

- **Do** держать сукно и дерево только на доске; интерфейс — бумажный.
- **Do** подсвечивать состояние латунью и сохранять его до ответа игрока.
- **Do** показывать часы и код табулярными цифрами, focus — латунным кольцом.
- **Don't** использовать градиентный текст, свечение и вложенные карточки.
- **Don't** превращать текстуры доски в фон интерфейса или добавлять декоративные анимации.
- **Don't** ставить серый текст на цветном фоне и выдумывать брендовые элементы.
