# Установка навыков OpenCode

Гайд по установке всех скиллов, которые сейчас доступны в этой сессии. Отдельной команды `npm install` для них нет: OpenCode автоматически находит `SKILL.md` в известных каталогах.

Проверено для **OpenCode V2**. Полная документация: <https://opencode.ai/v2/docs/skills>.

---

## Что сейчас доступно

### Переносимые скиллы проекта

Они лежат в `.opencode/skills/` этого репозитория — всего 14 штук:

| ID | Назначение |
|---|---|
| `brainstorming` | обязателен перед творческой работой: уточнить задачу, выбрать подход, написать design doc |
| `code-review` | ревью изменений с двух осей: стандарты репозитория и соответствие спекам |
| `codebase-design` | словарь deep modules: интерфейсы, границы, тестируемость |
| `dispatching-parallel-agents` | распараллеливание независимых задач через subagent |
| `finance-tracker-architecture` | архитектура именно этого проекта: слои, деньги/даты, SQL, миграции |
| `graphify` | запросы к графу кода в `graphify-out/`, навигация и объяснения |
| `impeccable` | дизайн и UX-полировка: shape/critique/audit/polish/layout и др. |
| `receiving-code-review` | технически строгая реакция на ревью вместо слепого согласия |
| `subagent-driven-development` | выполнение плана: задача → реализация → ревью |
| `systematic-debugging` | поиск корневой причины бага/теста перед исправлением |
| `tdd` | test-driven development, red-green-refactor |
| `verification-before-completion` | доказательства до утверждения «готово/проходит» |
| `writing-for-agents` | написание и правка SKILL.md, AGENTS.md, CLAUDE.md |
| `writing-plans` | превращение спеки в план с задачами и проверками |

### Встроенные скиллы

Они поставляются вместе с OpenCode и **не копируются**:

- `opencode` — всё об самом OpenCode: конфиг, CLI, MCP, плагины, SDK, V1→V2;
- `report` — публикация issue об OpenCode через GitHub CLI.

Если вы видите только 14 из списка выше — это нормально: `opencode` и `report` уже загружены движком.

---

## Вариант 1. Подключить без копирования (рекомендуется)

Добавьте путь к каталогу скиллов в глобальный конфиг OpenCode.

**Windows:** `~\.config\opencode\opencode.jsonc`  
**macOS/Linux:** `~/.config/opencode/opencode.jsonc`

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "skills": [
    "D:/programming/projects/finance tracker/.opencode/skills"
  ]
}
```

Пути с пробелами допустимы. Можно указать несколько каталогов — массивы `skills` из всех найденных конфигов объединяются.

После изменения перезапустите сервис:

```bash
opencode service restart
opencode service status
```

---

## Вариант 2. Скопировать в другой проект

Скиллы подхватываются автоматически из `.opencode/skills` целевого проекта.

```powershell
$src = "D:\programming\projects\finance tracker\.opencode\skills"
$dst = "D:\programming\projects\my-app\.opencode\skills"

New-Item -ItemType Directory -Force $dst | Out-Null

Get-ChildItem $src -Directory |
  Where-Object { $_.Name -ne 'finance-tracker-architecture' } |
  ForEach-Object { Copy-Item $_.FullName -Destination $dst -Recurse -Force }
```

`finance-tracker-architecture` исключён намеренно: он описывает структуру и правила именно этого репозитория. Если копируете скиллы **внутрь этого же проекта**, уберите `Where-Object` — скопируются все 14.

Для macOS/Linux:

```bash
SRC="$HOME/Programming/finance tracker/.opencode/skills"
DST="$HOME/Programming/my-app/.opencode/skills"
mkdir -p "$DST"
for d in "$SRC"/*/; do
  name=$(basename "$d")
  [ "$name" = "finance-tracker-architecture" ] && continue
  cp -R "$d" "$DST/"
done
```

---

## Вариант 3. Глобально для всех проектов

```powershell
$src = "D:\programming\projects\finance tracker\.opencode\skills"
$dst = Join-Path $HOME ".config\opencode\skills"

New-Item -ItemType Directory -Force $dst | Out-Null

Get-ChildItem $src -Directory |
  Where-Object { $_.Name -ne 'finance-tracker-architecture' } |
  ForEach-Object { Copy-Item $_.FullName -Destination $dst -Recurse -Force }
```

Системный уровень (для всех пользователей Windows) — `%ProgramData%\opencode\skills`; изменения требуют прав администратора. На macOS — `/Library/Application Support/opencode/skills`, на Linux — `/etc/opencode/skills`.

---

## Важные зависимости

- `graphify` ожидает установленный CLI `graphify` и актуальный `graphify-out/graph.json`. В другом проекте без графа скилл будет бесполезен.
- `impeccable` содержит собственные скрипты в своей папке; при первом запуске 일부 утилиты могут скачаться. Он также читает `PRODUCT.md` и `DESIGN.md` целевого проекта.
- `finance-tracker-architecture` опирается на `requirements.md`, `README.md` и структуру `src/` этого репозитория.
- Остальные скиллы — Markdown + папки `references/`/`scripts/`, дополнительных npm-пакетов не требуют.

---

## Как проверить установку

1. Перезапустите OpenCode (`opencode service restart`).
2. Начните сессию в проекте, куда скопировали скиллы.
3. Напишите в промпте `@brainstorming` или попросите агента загрузить `skill` с нужным ID.
4. Если содержимое `SKILL.md` появилось в контексте — установка работает.

IDs берутся из имени папки, а не из поля `name` в frontmatter. Например, папка `writing-plans/` даёт ID `writing-plans`; регистр важен.

---

## Устранение проблем

| Симптом | Причина и решение |
|---|---|
| Скилл не предлагается модели | Нет поля `description` во frontmatter или стоит `opencode/autoinvoke: false` |
| Скилл Loading fails | Файл должен быть либо `<id>.md` в корне источника, либо `SKILL.md` в папке `<id>/` |
| Загрузилась старая версия | Другой источник с тем же ID имеет более высокий приоритет; проверьте `.opencode/skills` проекта и глобальный каталог |
| Скилл заблокирован | Проверьте `permissions` с `action: "skill"` в `opencode.jsonc` |
| Изменения не подхватились | `opencode service restart`, затем новая сессия |

Порядок приоритета: built-in → `.claude/skills` → `.agents/skills` → `~/.config/opencode/skills` → `.opencode/skills` проекта → явно указанные в конфиге `skills`. Побеждает последний источник, определивший тот же ID.

---

## Ссылки

- Skills guide: <https://opencode.ai/v2/docs/skills>
- Config guide: <https://opencode.ai/v2/docs/config>
- Troubleshooting: <https://opencode.ai/v2/docs/troubleshooting>
