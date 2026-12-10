---
name: ui-system-and-a11y
description: >-
  Обеспечивает единую дизайн-систему 60-30-10, CSS Modules и доступность (a11y)
  в apps/client. Use when styling pages, building dropdowns, modals, forms, or
  interactive controls in apps/client.
---

# UI System & Accessibility

Палитра 60-30-10, токены `:root`, CSS Modules и `tabular-nums` описаны в `DESIGN.md` и `frontend-fsd`; здесь не дублируются. `data-mode` не заводить.

1. **Интерактивные паттерны**: не используй нативные `<details>` для меню. Дропдауны и модалки закрываются по `Escape` и клику вне, имеют `aria-expanded` и возвращают фокус на триггер.
2. **Живые статусы**: объявляй шах, результат партии и ошибки форм через `aria-live="polite"` или `role="alert"`.
3. **Подтверждения**: показывай панель подтверждения только после действия пользователя, не постоянно.

## Чек-лист перед завершением

- [ ] Дропдауны/модалки закрываются по `Escape` и клику вне, без `<details>`?
- [ ] Важные изменения объявлены через `aria-live`/`role="alert"`?
- [ ] Панель подтверждения появляется только по тригеру?
