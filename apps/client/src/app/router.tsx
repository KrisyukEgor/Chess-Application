import { createBrowserRouter, Navigate } from 'react-router-dom';

import { RequireSession } from '@/app/guards/RequireSession';
import { PrivateLayout } from '@/app/layouts/PrivateLayout';
import { PublicLayout } from '@/app/layouts/PublicLayout';
import { AdminPage } from '@/pages/admin';
import { ConfirmEmailPage } from '@/pages/confirm-email';
import { ForgotPasswordPage } from '@/pages/forgot-password';
import { FriendsPage } from '@/pages/friends';
import { HistoryPage } from '@/pages/history';
import { HistoryDetailPage } from '@/pages/history-detail';
import { HomePage } from '@/pages/home';
import { LoginPage } from '@/pages/login';
import { NotificationsPage } from '@/pages/notifications';
import { PrivacyPage } from '@/pages/privacy';
import { ProfilePage } from '@/pages/profile';
import { PublicProfilePage } from '@/pages/profile-public';
import { RegisterPage } from '@/pages/register';
import { ResetPasswordPage } from '@/pages/reset-password';
import { RoomPage } from '@/pages/room';
import { RoomDetailPage } from '@/pages/room-detail';

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/confirm-email', element: <ConfirmEmailPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
      { path: '/privacy', element: <PrivacyPage /> },
    ],
  },
  {
    element: <RequireSession />,
    children: [
      {
        element: <PrivateLayout />,
        children: [
          { path: '/', element: <HomePage /> },
          { path: '/room', element: <RoomPage /> },
          { path: '/room/:id', element: <RoomDetailPage /> },
          { path: '/history', element: <HistoryPage /> },
          { path: '/history/:id', element: <HistoryDetailPage /> },
          { path: '/friends', element: <FriendsPage /> },
          { path: '/profile', element: <ProfilePage /> },
          { path: '/profiles/:id', element: <PublicProfilePage /> },
          { path: '/admin', element: <AdminPage /> },
          { path: '/notifications', element: <NotificationsPage /> },
        ],
      },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
]);
