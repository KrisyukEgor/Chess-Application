import { useEffect, useState } from 'react';

import { ru } from '@/shared/i18n';
import { applyTheme, getInitialTheme, saveTheme, Theme } from '@/shared/lib';

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  useEffect(() => {
    applyTheme(theme);
    saveTheme(theme);
  }, [theme]);

  return (
    <button
      type="button"
      className="theme-toggle"
      title={ru.theme.toggle}
      aria-label={ru.theme.toggle}
      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
    >
      {theme === 'dark' ? '☀' : '☾'}
    </button>
  );
}
