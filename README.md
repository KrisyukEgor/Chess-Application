# Chess Monorepo ♟️

Полноценный production-ready монорепозиторий для шахматного приложения на базе **pnpm workspaces** и **Turborepo**.

## 📁 Структура монорепозитория

```text
chess-kursach/
├── apps/
│   ├── client/                  # Frontend: React 19 + Vite + TypeScript
│   │   ├── src/
│   │   │   ├── App.tsx          # Демо-компонент, потребляющий контракты и API
│   │   │   ├── index.css
│   │   │   ├── main.tsx
│   │   │   └── vite-env.d.ts
│   │   ├── index.html
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── tsconfig.node.json
│   │   └── vite.config.ts       # Настроен proxy /api -> http://localhost:3000 и алиасы к @chess/shared
│   │
│   └── server/                  # Backend: NestJS 11 + Express + TypeScript
│       ├── src/
│       │   ├── app.controller.ts
│       │   ├── app.module.ts
│       │   ├── app.service.ts
│       │   └── main.ts          # Запуск на порту 3000 (CORS включен)
│       ├── nest-cli.json
│       ├── package.json
│       ├── tsconfig.build.json
│       └── tsconfig.json
│
├── packages/
│   └── shared/                  # Общие контракты, DTO, типы и интерфейсы
│       ├── src/
│       │   ├── types/
│       │   │   └── chess.ts     # Square, Piece, ChessMoveDto, GameStateDto и др.
│       │   └── index.ts
│       ├── package.json
│       └── tsconfig.json
│
├── .gitignore                   # Чистый gitignore без лишнего мусора
├── package.json                 # Корневой package.json со скриптами turbo
├── pnpm-workspace.yaml          # Определение воркспейсов и зависимостей
├── tsconfig.base.json           # Базовый tsconfig
└── turbo.json                   # Пайплайны сборки, dev-режима и кэширования
```

---

## 🚀 Быстрый старт

### 1. Установка зависимостей
```bash
pnpm install
```

### 2. Запуск в режиме разработки (одновременно Frontend и Backend)
```bash
pnpm dev
```
- **Frontend (Vite)**: [http://localhost:5173](http://localhost:5173)
- **Backend (NestJS API)**: [http://localhost:3000/api/health](http://localhost:3000/api/health)
  - Тестовый endpoint шахматного состояния: `GET http://localhost:3000/api/chess/initial-state`

### 3. Сборка всех проектов
```bash
pnpm build
```

---

## 🧩 Работа с пакетом `@chess/shared`
Все общие DTO, модели и энумы описываются в `packages/shared/src/` и экспортируются через `packages/shared/src/index.ts`.

Импорт доступен как на фронтенде, так и на бэкенде:
```typescript
import { GameStateDto, ChessMoveDto, PieceColor } from '@chess/shared';
```
