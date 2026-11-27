---
name: Chess Application
description: Светлая и тёмная веб-интерфейс шахматной платформы: комнаты, партии, аутентификация.
colors:
  bg: "#f4f6fb"
  surface: "#ffffff"
  text: "#14213d"
  muted: "#5b6478"
  border: "#d8deea"
  primary: "#2563eb"
  primary-text: "#ffffff"
  danger: "#b42318"
  danger-bg: "#fef3f2"
  success: "#067647"
  success-bg: "#ecfdf3"
  bg-dark: "#0f172a"
  surface-dark: "#1a2438"
  text-dark: "#e6ecf8"
  muted-dark: "#98a4bb"
  border-dark: "#2c3850"
  primary-dark: "#7cb0ff"
typography:
  body:
    fontFamily: "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1rem"
    lineHeight: 1.5
  brand:
    fontWeight: 700
    fontSize: "1rem"
    letterSpacing: "0.02em"
  card-title:
    fontSize: "1.5rem"
  panel-title:
    fontSize: "1.15rem"
rounded:
  sm: "10px"
  md: "14px"
  lg: "16px"
  pill: "999px"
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
    border: "1px solid {colors.border}"
    rounded: "{rounded.sm}"
  card:
    backgroundColor: "{colors.surface}"
    border: "1px solid {colors.border}"
    rounded: "{rounded.lg}"
    padding: "{spacing.xl}"
    boxShadow: "0 18px 40px rgba(20, 33, 61, 0.08)"
---

## Overview

Интерфейс строится из двух оболочек: публичной (`PublicLayout`) для аутентификации и приватной (`PrivateLayout`) для игровых экранов. Визуальный язык — спокойный, на тонких границах и панелях, без декоративных градиентов.

## Colors

Основная пара — `primary` на `surface`; ошибки и успех имеют собственный тёмный текст и светлый фон. В тёмной теме цвета переопределяются через `:root[data-theme='dark']`; тема выбирается из localStorage или `prefers-color-scheme`.

## Typography

Одно семейство шрифтов на весь интерфейс. Иерархия строится размером и весом, а не сменой гарнитуры. Подписи полей и вторичный текст используют `muted`.

## Layout

Публичные экраны центрируются в `min-height: 100vh` с сеткой `place-items: center`. Контентные страницы ограничены `max-width: 720px`. Карточки и панели — `display: grid` с отступом 16px между детьми. Нижняя граница адаптивности — 360px; на узких экранах уменьшаются только отступы.

## Elevation & Depth

Глубина создаётся тонкой границей `border` и мягкой тенью карточки. Карточки не вкладываются друг в друга.

## Shapes

Поля, кнопки и уведомления — скругление 10px, карточки — 14–16px, бейджи — пилюля. Круглая кнопка переключения темы — 50%.

## Components

Основная и ghost-кнопка, поле ввода с состоянием ошибки, уведомления error/success, карточка аутентификации, панель профиля, список сессий, бейдж статуса. Состояния реализованы в `apps/client/src/index.css`.

## Do's and Don'ts

- Сохранять: тонкие границы, предсказуемые отступы, один шрифт, явные состояния фокуса и ошибки.
- Избегать: градиентный текст, свечение, вложенные карточки, серый текст на цветном фоне, выдуманные брендовые элементы.
