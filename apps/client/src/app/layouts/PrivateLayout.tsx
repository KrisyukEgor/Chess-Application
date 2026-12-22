import { Outlet } from 'react-router-dom';

import { Header } from './Header';

export function PrivateLayout() {
  return (
    <div className="private-layout">
      <Header variant="private" />
      <main>
        <Outlet />
      </main>
    </div>
  );
}
