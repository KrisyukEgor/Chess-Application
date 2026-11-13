import { createBrowserRouter, Navigate } from 'react-router-dom';

import { RequireSession } from '@/app/guards/RequireSession';
import { PrivateLayout } from '@/app/layouts/PrivateLayout';
import { PublicLayout } from '@/app/layouts/PublicLayout';
import { ConfirmEmailPage } from '@/pages/confirm-email';
import { ForgotPasswordPage } from '@/pages/forgot-password';
import { HomePage } from '@/pages/home';
import { LoginPage } from '@/pages/login';
import { RegisterPage } from '@/pages/register';
import { ResetPasswordPage } from '@/pages/reset-password';

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/confirm-email', element: <ConfirmEmailPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
    ],
  },
  {
    element: <RequireSession />,
    children: [
      {
        element: <PrivateLayout />,
        children: [{ path: '/', element: <HomePage /> }],
      },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
]);
