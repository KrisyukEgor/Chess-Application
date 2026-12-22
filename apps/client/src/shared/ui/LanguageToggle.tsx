import { availableLocales, getLocale, ru, setLocale } from '@/shared/i18n';

import styles from './ToggleButton.module.css';

export function LanguageToggle() {
  const current = getLocale();
  const next =
    availableLocales[(availableLocales.indexOf(current) + 1) % availableLocales.length];

  return (
    <button
      type="button"
      className={styles.toggle}
      title={ru.language.toggle}
      aria-label={ru.language.toggle}
      onClick={() => setLocale(next)}
    >
      {current.toUpperCase()}
    </button>
  );
}
