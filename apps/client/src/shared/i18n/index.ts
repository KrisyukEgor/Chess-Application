import { FALLBACK_LOCALE, LOCALE_STORAGE_KEY } from '@/shared/lib/constants';

import ruMessages, { Messages } from './locales/ru';

const modules = import.meta.glob<{ default: Messages }>('./locales/*.ts', { eager: true });
const dictionaries = Object.fromEntries(
  Object.entries(modules).map(([path, module]) => [
    path.slice('./locales/'.length, -'.ts'.length),
    module.default,
  ]),
) as Record<string, Messages>;

export const availableLocales = Object.keys(dictionaries).sort();

export function getLocale(): string {
  const saved = localStorage.getItem(LOCALE_STORAGE_KEY);
  return saved && dictionaries[saved] ? saved : FALLBACK_LOCALE;
}

export function setLocale(locale: string): void {
  localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  window.location.reload();
}

// ru — выбранный словарь; имя сохранено ради существующих импортов.
export const ru: Messages = dictionaries[getLocale()] ?? ruMessages;
