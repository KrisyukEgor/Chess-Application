---
version: 1
slug: "src-app-router-tsx"
primary_target: "src/app/router.tsx"
related_targets: []
---

# Game & room surfaces — apps/client

Scope: web, React 19 + Vite, FSD; режим Operate. Аудитория: зарегистрированный игрок, который хочет быстро сесть за партию; сценарий — комната-хаб как вход в игру, одинаково на desktop и mobile (360–1440px). Job: создать или занять комнату, сесть за доску, сделать ход и получить состояние по `game:state`. Real content: `RoomDto`, `GameStateDto`, `WS_EVENTS`, RU/EN. Constraints: `@chess/shared` — единственный источник типов; TanStack Query для `['room', id]` / `['game', id]`, Zustand только для ориентации доски и выбранной клетки; сервер авторитетен. Дизайн-система и токены — в `DESIGN.md`: dark-first, `data-theme="light"` для светлой темы, `data-mode` не используется.

## Direction contract

THESIS: комната не дублирует партию и не уводит с экрана — карта матча на месте разворачивается в доску, когда садится соперник; отказ от привычного «lobby → переход → game».

OWN-WORLD: глубокий тёплый графит `--bg`, нейтральные поверхности `--surface`/`--surface-alt`, тонкие границы; доска с зелёными полями `--board-light`/`--board-dark`, акцент `--primary` на главных действиях, латунь `--accent` только на состояниях (последний ход, премув, бейджи). Табулярные цифры, низкая плотность вокруг доски, плотная колонка ходов. Цвета доски не становятся фоном интерфейса.

STORY: игрок видит код комнаты, чип цвета и штамп контроля времени; понимает, кто уже за столом; сел соперник — карта становится партией без навигации; предложение ничьей или takeback остаётся подсвеченным, пока игрок не ответит.

FIRST VIEWPORT: desktop — доска по центру слева, справа карта матча/панель партии с кодом, слотами игроков, часами и действиями; мобильный — доска первая, панель под ней, часы над доской. Первичное действие — «Создать комнату» и поле кода в карте.

FORM: «Тёмный минимализм (dark-first)» по `DESIGN.md`. Signature move: разворот карты матча в панель партии на том же месте. Raise: изменение держится, пока не замечено (дисциплина gate board).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
