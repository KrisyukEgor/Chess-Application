---
name: changes-log
description: >-
  Обязательный журнал изменений Chess Application. Use before and after EVERY
  request that edits any file, and whenever the user mentions changes, changes.md,
  diff, "что изменилось", or asks to record work. Требует перечитать AGENTS.md и
  этот скилл перед запросом, проверить код по существующим скиллам
  (backend-architecture, frontend-fsd, ponytail), после правок проверить
  архитектуру и структуру папок и записать каждое изменение в changes.md
  реальными diff-блоками: удалённые строки с "-", добавленные с "+".
---

# Changes log

Правило репозитория: ни одно изменение файлов не считается завершённым, пока оно не записано в `changes.md` как diff.

## Перед каждым запросом

1. Перечитай `AGENTS.md` (ponytail) и этот файл.
2. Определи затронутую часть проекта и загрузи её скилл:
   - `apps/server` → `backend-architecture`;
   - `apps/client` → `frontend-fsd`.
3. Просмотри код, который будешь менять, и его вызовы. Составь полный список файлов, тестов и конфигов, которых касается изменение.

## После правок

1. Перепроверь diff по правилам загруженных скиллов: слои, импорты, контракты `@chess/shared`, отсутствие дублей, KISS/YAGNI. Отклонения исправь до записи в журнал.
2. Проверь архитектуру и структуру папок по чек-листу ниже и пройди по всему дереву `apps/server/src` и `apps/client/src`, а не только по изменённым файлам. Файл не на своём месте или потерян баррель — исправь до записи в журнал.
3. Запусти проверки, которые требует изменение: тесты, сборка, `pnpm lint` (включая границы слоёв).
4. Запиши изменение в `changes.md` (см. формат ниже). Сначала реальный diff, потом — при необходимости — одна строка пояснения.

## Проверка архитектуры и структуры папок

Выполняется после каждой правки, а не только при добавлении файла.

Backend (`apps/server`, скилл `backend-architecture`):

- Файл лежит в своём слое: `domain/`, `application/`, `infrastructure/`, `presentation/`; сервис сценария — в `application/`, а не в корне модуля.
- `domain/` не импортирует Nest, Prisma, `chess.js` и HTTP; репозиторий там — интерфейс.
- Зависимости идут вниз: `presentation` → `application` → `domain`; инфраструктура реализует интерфейс домена.
- Чужой модуль — через публичный баррель (`index.ts` модуля, а для value objects — `domain/index.ts`) или интерфейс приложения; импортировать файлы соседнего `domain/` напрямую нельзя.
- Нет новых in-memory репозиториев, дублей `PrismaService`, второго event bus и обходов инкапсуляции через `['props']`.
- В каталоге без `index.ts` не больше 7 файлов; иначе — подпапки по ответственности со своими `index.ts`.
- Тест лежит рядом с тем, что проверяет.

Frontend (`apps/client`, скилл `frontend-fsd`):

- Файл лежит в `app/`, `pages/`, `features/`, `entities/` или `shared/`; слайс наружу открывается через `index.ts`.
- Импорт только вниз: `pages` → `features` → `entities` → `shared`; `app` собирает страницы и провайдеры.
- Фича не импортирует другую фичу, сущность — фичу или другую сущность, `shared` — верхние слои.
- Нет `widgets`/`processes`, второго `QueryClient`, глобального Zustand-стора и дублей DTO из `@chess/shared`.
- В каталоге без `index.ts` не больше 7 файлов; иначе — подпапки по ответственности со своими `index.ts`.
- Серверное состояние — TanStack Query, клиентское — Zustand, формы — React Hook Form.

Если правка меняет раскладку, обнови и скилл, и `changes.md`, чтобы правило и код не расходились.

### Инвентаризация папок

Выполняется после каждого запроса вместе с проверкой выше.

1. Получи полное дерево, а не список изменённых файлов:

   ```bash
   find apps/server/src -type f | sort
   find apps/client/src -type f | sort
   ```

2. Сверь каждый каталог с эталоном из `backend-architecture` (backend) и `frontend-fsd` (frontend). Папка без файлов не нужна; файл вне своего слоя — перенеси.
3. Проверь баррели: каждый каталог, который импортируется снаружи, имеет `index.ts`, и он экспортирует всё публичное содержимое каталога.
4. Посчитай файлы в каждом каталоге без `index.ts`. Если их больше 7, сгруппируй по ответственности в подпапки (`services/`, `email/`, `repositories/`, `mailer/`, `form/`, `feedback/`) и добавь каждой `index.ts`. 2–7 связанных файлов оставь в одной папке; группы `common/`, `utils/`, `helpers/` не заводи.
5. Проверь мусор: `*.js`, `*.d.ts`, `*.js.map` рядом с исходниками, пустые каталоги, дубли `index.ts`, файлы модуля в корне вместо слоя.
6. Если раскладка изменилась, обнови эталон в слоевом скилле и запиши это изменение в `changes.md`.

Эталон backend:

```
apps/server/src/
  <module>/
    domain/
      aggregate-roots/index.ts
      entities/index.ts
      events/index.ts
      value-objects/index.ts
      *.repository.interface.ts
      index.ts
    application/
      *.service.ts, *.types.ts, *.constants.ts, index.ts
    infrastructure/
      prisma-*.repository.ts, *.client.ts, *.mailer.ts, index.ts
    presentation/
      dto/index.ts
      decorators/index.ts
      guards/index.ts
      *.controller.ts, *.gateway.ts, *.presenter.ts, index.ts
    <module>.module.ts
    index.ts
  shared/
    application/index.ts
    config/index.ts
    domain/index.ts
    infrastructure/index.ts
    shared.module.ts
```

`shared` не имеет корневого `index.ts`: импорт идёт через баррель слоя (`@/shared/domain`, `@/shared/infrastructure` и т.д.). Папка (`entities/`, `events/`, `aggregate-roots/`, `guards/`) создаётся только вместе с файлом.

Эталон frontend:

```
apps/client/src/
  app/                     App.tsx, router.tsx, guards/, layouts/ — без корневого index.ts
  pages/<slice>/           index.ts, ui/<Page>.tsx
  features/<slice>/        index.ts, model/, ui/
  entities/<entity>/       index.ts, api/, model/
  shared/api/index.ts
  shared/i18n/index.ts
  shared/lib/index.ts
  shared/ui/index.ts
```

Публичный API слайса — только его корневой `index.ts`. Внутренние `api/`, `model/`, `ui/` и `locales/` баррелей не требуют. `app` — точка сборки, снизу его не импортируют.

## Формат записи

Новый раздел добавляется сверху, сразу после `# Changes`; старые разделы не переписывать.

````
## YYYY-MM-DD — короткое название

Одно предложение: что и зачем сделано.

### `путь/к/файлу` — изменён | новый файл | удалён

```diff
@@ -1,3 +1,3 @@
-старая строка
+новая строка
 контекст
```
````

Требования к diff:

- Бери фактические строки из `git diff`, не пересказывай их.
- `-` — удалённая строка, `+` — добавленная, строки с пробелом в начале — контекст.
- Сохраняй `@@`-заголовки; служебные строки `diff --git`, `index`, `---`, `+++`, `new file mode`, `deleted file mode` убирай.
- Для нового файла: `git diff --no-index -- /dev/null <file>` (все строки с `+`).
- Для удалённого файла: обычный diff (все строки с `-`).
- Один файл — один заголовок `###` и один блок ```` ```diff ````.
- Генерируемые артефакты (`*.tsbuildinfo`, `dist/`) не включать.
- При изменении зависимостей добавляй строку: `` - `pnpm-lock.yaml`: зафиксирована `<package@version>`. ``
- Если файлов много, группируй по модулям/слоям, но не смешивай два файла в одном блоке.

## Проверка перед ответом

- Архитектура и структура папок проверены по чек-листу выше; файлы лежат в своих слоях.
- Полное дерево `apps/server/src` и `apps/client/src` просмотрено после правок; каждый каталог на своём месте, баррели на месте, мусора нет.
- В `changes.md` есть раздел с сегодняшней датой и всеми изменёнными файлами.
- Число открывающих и закрывающих ```` ``` ```` совпадает.
- Diff в журнале совпадает с `git diff` по этим файлам.
- В ответе пользователю перечислены выполненные проверки и их результат.

Сам `changes.md` в журнал не записывается.
