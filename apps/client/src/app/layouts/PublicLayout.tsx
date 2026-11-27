import { Outlet } from 'react-router-dom';

import { LanguageToggle, ThemeToggle } from '@/shared/ui';

export function PublicLayout() {
  return (
    <div className="public-layout">
      <div className="public-layout__theme">
        <LanguageToggle />
        <ThemeToggle />
      </div>
      <Outlet />
    </div>
  );
}
