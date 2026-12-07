import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';

import { RequireSession } from '@/app/guards/RequireSession';
import { PrivateLayout } from '@/app/layouts/PrivateLayout';
import { PublicLayout } from '@/app/layouts/PublicLayout';
import { useSession } from '@/entities/user';
import { ROUTES } from '@/shared/lib';
import { PageLoader } from '@/shared/ui';

const AdminPage = lazy(() => import('@/pages/admin').then((m) => ({ default: m.AdminPage })));
const ConfirmEmailPage = lazy(() =>
  import('@/pages/confirm-email').then((m) => ({ default: m.ConfirmEmailPage })),
);
const ForgotPasswordPage = lazy(() =>
  import('@/pages/forgot-password').then((m) => ({ default: m.ForgotPasswordPage })),
);
const FriendsPage = lazy(() => import('@/pages/friends').then((m) => ({ default: m.FriendsPage })));
const HistoryPage = lazy(() => import('@/pages/history').then((m) => ({ default: m.HistoryPage })));
const HistoryDetailPage = lazy(() =>
  import('@/pages/history-detail').then((m) => ({ default: m.HistoryDetailPage })),
);
const HomePage = lazy(() => import('@/pages/home').then((m) => ({ default: m.HomePage })));
const LandingPage = lazy(() => import('@/pages/landing').then((m) => ({ default: m.LandingPage })));
const LoginPage = lazy(() => import('@/pages/login').then((m) => ({ default: m.LoginPage })));
const NotificationsPage = lazy(() =>
  import('@/pages/notifications').then((m) => ({ default: m.NotificationsPage })),
);
const PrivacyPage = lazy(() => import('@/pages/privacy').then((m) => ({ default: m.PrivacyPage })));
const ProfilePage = lazy(() => import('@/pages/profile').then((m) => ({ default: m.ProfilePage })));
const PublicProfilePage = lazy(() =>
  import('@/pages/profile-public').then((m) => ({ default: m.PublicProfilePage })),
);
const RegisterPage = lazy(() =>
  import('@/pages/register').then((m) => ({ default: m.RegisterPage })),
);
const ResetPasswordPage = lazy(() =>
  import('@/pages/reset-password').then((m) => ({ default: m.ResetPasswordPage })),
);
const RoomPage = lazy(() => import('@/pages/room').then((m) => ({ default: m.RoomPage })));
const RoomDetailPage = lazy(() =>
  import('@/pages/room-detail').then((m) => ({ default: m.RoomDetailPage })),
);

function withSuspense(node: ReactNode) {
  return <Suspense fallback={<PageLoader />}>{node}</Suspense>;
}

function RootRoute() {
  const session = useSession();

  if (session.isPending) {
    return <PageLoader />;
  }

  return session.data ? <PrivateLayout /> : <PublicLayout />;
}

function RootIndex() {
  const session = useSession();
  return withSuspense(session.data ? <HomePage /> : <LandingPage />);
}

export const router = createBrowserRouter([
  {
    path: ROUTES.home,
    element: <RootRoute />,
    children: [{ index: true, element: <RootIndex /> }],
  },
  {
    element: <PublicLayout />,
    children: [
      { path: ROUTES.login, element: withSuspense(<LoginPage />) },
      { path: ROUTES.register, element: withSuspense(<RegisterPage />) },
      { path: ROUTES.confirmEmail, element: withSuspense(<ConfirmEmailPage />) },
      { path: ROUTES.forgotPassword, element: withSuspense(<ForgotPasswordPage />) },
      { path: ROUTES.resetPassword, element: withSuspense(<ResetPasswordPage />) },
      { path: ROUTES.privacy, element: withSuspense(<PrivacyPage />) },
    ],
  },
  {
    element: <RequireSession />,
    children: [
      {
        element: <PrivateLayout />,
        children: [
          { path: ROUTES.room, element: withSuspense(<RoomPage />) },
          { path: '/room/:id', element: withSuspense(<RoomDetailPage />) },
          { path: ROUTES.history, element: withSuspense(<HistoryPage />) },
          { path: '/history/:id', element: withSuspense(<HistoryDetailPage />) },
          { path: ROUTES.friends, element: withSuspense(<FriendsPage />) },
          { path: ROUTES.profile, element: withSuspense(<ProfilePage />) },
          { path: '/profiles/:id', element: withSuspense(<PublicProfilePage />) },
          { path: ROUTES.admin, element: withSuspense(<AdminPage />) },
          { path: ROUTES.notifications, element: withSuspense(<NotificationsPage />) },
        ],
      },
    ],
  },
  {
    path: '*',
    element: <Navigate to={ROUTES.home} replace />,
  },
]);
