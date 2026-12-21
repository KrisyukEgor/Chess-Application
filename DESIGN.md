---
name: Chess Application
description: Тёмный минимализм (dark-first) с чистой светлой темой; токены едины, акценты — только в точках фокуса.
colors:
  dark:
    bg: "#161512"
    surface: "#201e1a"
    surface-alt: "#2a2722"
    text: "#f0efea"
    muted: "#9c9a92"
    border: "rgba(255, 255, 255, 0.09)"
    primary: "#3fa36c"
    primary-text: "#0d1611"
    accent: "#d4a359"
    accent-soft: "rgba(212, 163, 89, 0.16)"
    danger: "#e06c5f"
    danger-bg: "rgba(224, 108, 95, 0.14)"
    success: "#4fc183"
    success-bg: "rgba(79, 193, 131, 0.14)"
    board-light: "#eeeed2"
    board-dark: "#769656"
    wood: "#302d27"
    wood-dark: "#23201b"
  light:
    bg: "#f6f6f4"
    surface: "#ffffff"
    surface-alt: "#ecece8"
    text: "#1a1a18"
    muted: "#666660"
    border: "#e2e2dc"
    primary: "#2e8b57"
    primary-text: "#ffffff"
    accent: "#b88435"
    accent-soft: "#f5ebd8"
    danger: "#c0392b"
    danger-bg: "#fdecea"
    success: "#247a4b"
    success-bg: "#e7f5ed"
    board-light: "#eeeed2"
    board-dark: "#769656"
    wood: "#d6d3cb"
    wood-dark: "#b8b4aa"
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
    backgroundColor: "{colors.dark.primary}"
    textColor: "{colors.dark.primary-text}"
    rounded: "{rounded.sm}"
    padding: "11px 16px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.dark.text}"
    rounded: "{rounded.sm}"
    padding: "11px 16px"
  button-danger:
    backgroundColor: "{colors.dark.danger}"
    textColor: "{colors.dark.surface}"
    rounded: "{rounded.sm}"
    padding: "11px 16px"
  card:
    backgroundColor: "{colors.dark.surface}"
    rounded: "{rounded.lg}"
    padding: "{spacing.xl}"
  board:
    backgroundColor: "{colors.dark.board-dark}"
    rounded: "{rounded.board}"
  notice-held:
    backgroundColor: "{colors.dark.accent-soft}"
    textColor: "{colors.dark.text}"
    rounded: "{rounded.sm}"
    padding: "{spacing.md}"
---

## Overview

**Creative North Star: тёмный минимализм (dark-first)**

Интерфейс — тихая рабочая поверхность, на которой доска и главные действия остаются единственными точками интереса. Тёмная тема задана в `:root`; светлая включается через `data-theme="light"` и хранится в `localStorage`. `data-mode` не используется.

Плотность двухуровневая: вокруг доски воздух, панель ходов и таблицы плотные. Акценты занимают не более 10% площади — кнопки, бордеры фокуса, бейджи, подсветка состояния. RU/EN — через `shared/i18n`, захардкоженных пользовательских строк нет.

**Key Characteristics:**

- Один фон `var(--bg)` и одна ширина контейнера для всех страниц; «бумажных» и «суконных» режимов больше нет.
- Латунь (`--accent`) обозначает состояние: последний ход, выбранную клетку, висящее предложение; мигание запрещено.
- Доска одинакова в обеих темах (`--board-light` / `--board-dark`), рамка тонкая, без тяжёлого дерева.
- Часы, коды, счётчики и номера ходов — `font-variant-numeric: tabular-nums`.

## Colors

Правило **60-30-10**: 60% — фон `--bg` и воздух, 30% — поверхности `--surface` / `--surface-alt` и границы `--border`, 10% — `--primary`, `--accent` и семантика `--danger` / `--success`.

### Primary

- `--primary`: главные CTA, активная ссылка в шапке, `focus-visible` полей. Тёмная тема `#3fa36c`, светлая `#2e8b57`.
- `--accent`: последний ход, премув, бейджи, подсветка ожидающего действия. Фон подсказок — `--accent-soft`.

### Neutral

- `--bg`, `--surface`, `--surface-alt`: три уровня одной нейтральной гаммы без жёлтого оттенка в светлой теме.
- `--text` и `--muted`: основной и вторичный текст; на цветном фоне вторичный текст не серый, а из той же палитры.
- `--board-light` и `--board-dark`: только шахматная доска; `--wood` / `--wood-dark` — её тонкая кромка, не фон интерфейса.

**The Board Boundary Rule.** Цвета и текстуры доски не выходят за пределы доски: кнопки, поля и панели остаются нейтральными поверхностями.

## Typography

Один Inter с системным fallback. Иерархия строится размером, весом и межстрочным интервалом, а не сменой гарнитуры. Для фигур — набор SVG-силуэтов Cburnett.

### Hierarchy

- **Page title** (700, 1.6rem, 1.2): заголовок страницы.
- **Panel title** (600, 1.15rem): заголовок карточки и панели партии.
- **Body** (400, 1rem, 1.5): формы, описания, списки.
- **Label** (400, 0.875rem): подписи полей; вторичный текст — `--muted`.
- **Clock** (700, 1.1rem, tabular-nums): таймеры, код комнаты, номера ходов.

**The Tabular Rule.** Всё, что меняется во времени, использует табулярные цифры — строки не «прыгают».

## Layout

Публичные экраны центрируются и используют карточку `max-width: 420px`; `/privacy` — читаемая колонка `max-width: 68ch`. Приватные страницы живут в контейнере `max-width: 1120px`, игровой экран — `1240px`. Карта матча — сетка `minmax(0, 1fr) + 340px` с зазором 24px; до 900px она становится одной колонкой, доска идёт первой. Нижняя граница адаптивности — 360px.

## Elevation & Depth

Глубина — тонкая граница `--border` и мягкая тень `--shadow` (только у всплывающих панелей). Карточки не вкладываются друг в друга; градиентный текст, свечение и декоративные тени запрещены.

## Shapes

Поля, кнопки и уведомления — `{rounded.sm}`; панели — `{rounded.md}`; карточки — `{rounded.lg}`; бейджи — `{rounded.pill}`; доска — `{rounded.board}`. Переключатель темы — окружность.

## Components

### Buttons

- Primary: `--primary` / `--primary-text`, фокус — кольцо `--accent`.
- Ghost: прозрачный фон и граница `--border`.
- Danger: `--danger` для сдачи, блокировки и ошибок.
- Disabled: opacity 0.55, курсор по умолчанию.

### Inputs

Фон `--surface`, граница `--border`, радиус 10px; фокус — кольцо `--accent`, ошибка — граница `--danger`. Код комнаты — крупные табулярные символы с трекингом.

### Match card and board

Доска и панель состояния лежат в одной карте `--surface` с тонкой границей. Клетки последнего хода получают лёгкий `--accent`, выбранная — акцентный обод, шах — `--danger`. Переход из ожидания в партию — один короткий `transform` (220ms, ease-out); других анимаций нет.

### Held notice

Висящее предложение ничьи или отмены хода имеет фон `--accent-soft`, остаётся видимым до ответа игрока и появляется только после действия.

### Menus and confirmations

Дропдауны и модалки закрываются по `Escape` и клику вне, имеют `aria-expanded` и возвращают фокус на триггер. Нативные `<details>` для меню не используются. Важные статусы объявляются через `aria-live="polite"` или `role="alert"`.

## Styles in code

Локальные стили слайсов и страниц лежат в `*.module.css` рядом с компонентом. В `index.css` остаются только `:root`-токены, reset и базовые примитивы (`.button`, `.field__input`, `.alert`, `.badge`). Значения токенов не дублируются в компонентах.

## Do's and Don'ts

- **Do** держи акценты точечными и сохраняй состояние до ответа игрока.
- **Do** показывай часы, коды и таблицы табулярными цифрами.
- **Do** используй общие `:root`-токены и CSS Modules для новых экранов.
- **Don't** заводи `data-mode`, градиентный текст, свечение и вложенные карточки.
- **Don't** выноси цвета доски в фон интерфейса или добавляй декоративные анимации.
- **Don't** хардкодь пользовательские строки и значения токенов.
