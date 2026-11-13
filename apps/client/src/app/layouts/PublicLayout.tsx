import { Outlet } from 'react-router-dom';

import { ThemeToggle } from '@/shared/ui';

export function PublicLayout() {
  return (
    <div className="public-layout">
      <div className="public-layout__theme">
        <ThemeToggle />
      </div>
      <Outlet />
    </div>
  );
}
