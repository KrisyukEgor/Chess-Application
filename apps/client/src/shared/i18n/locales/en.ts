import type { Messages } from './ru';

export const en = {
  appName: 'Chess Platform',
  common: {
    loading: 'Loading…',
    backToLogin: 'Back to sign in',
    email: 'Email',
    username: 'Username',
    password: 'Password',
    passwordRepeat: 'Repeat password',
    networkError: 'Server is unavailable. Check your connection.',
    unknownError: 'Something went wrong. Try again.',
  },
  theme: {
    toggle: 'Toggle theme',
  },
  language: {
    toggle: 'Change language',
  },
  login: {
    title: 'Sign in',
    subtitle: 'Email or username and password',
    login: 'Email or username',
    submit: 'Sign in',
    noAccount: 'No account?',
    register: 'Sign up',
    forgot: 'Forgot password?',
  },
  register: {
    title: 'Sign up',
    subtitle: 'Email confirmation is required',
    email: 'Email',
    username: 'Username (3–20 characters, Latin letters, digits, _ and -)',
    password: 'Password (8+ characters, letters and digits)',
    consent: 'I agree to the processing of personal data according to the',
    privacyLink: 'privacy policy',
    submit: 'Create account',
    haveAccount: 'Already have an account?',
    login: 'Sign in',
    done: 'The email has been sent. Check your inbox and follow the link — it is valid for 24 hours.',
  },
  verify: {
    title: 'Email confirmation',
    loading: 'Confirming email…',
    success: 'Email confirmed. You can sign in now.',
    missingToken: 'The link has no confirmation token.',
  },
  forgot: {
    title: 'Password recovery',
    subtitle: 'If the address is registered and confirmed, the email will arrive within a minute',
    submit: 'Send link',
    done: 'If the address is registered and confirmed, a link has been sent. It is valid for 30 minutes.',
  },
  reset: {
    title: 'New password',
    submit: 'Change password',
    done: 'Password changed. All sessions are closed, sign in again.',
    missingToken: 'The link has no recovery token.',
  },
  home: {
    title: 'You are signed in',
    email: 'Email',
    username: 'Username',
    role: 'Role',
    rolePlayer: 'Player',
    roleAdmin: 'Administrator',
    verified: 'Email confirmed',
    logout: 'Sign out',
    logoutAll: 'Sign out everywhere',
  },
  sessions: {
    title: 'Active sessions',
    current: 'Current',
    revoke: 'Revoke',
    empty: 'No other active sessions.',
    unknownDevice: 'Unknown device',
  },
  privacy: {
    title: 'Privacy policy',
    updated: 'Version of November 13, 2026',
    intro:
      'Chess Platform processes personal data only to operate accounts and game features.',
    dataTitle: 'What data is stored',
    data: 'Email address, username, password hash, session and game history. Passwords are never stored in plain text.',
    purposeTitle: 'Why',
    purpose:
      'Authentication, email confirmation, access recovery, account protection and game statistics.',
    storageTitle: 'Retention and sharing',
    storage:
      'Data is stored on the platform server. Email is used only for service messages and is never shared with other players.',
    rightsTitle: 'Your rights',
    rights:
      'You can request account deletion or data correction through platform support.',
    contactTitle: 'Contact',
    contact: 'For data processing questions, contact the platform administrator.',
    back: 'Back to sign up',
  },
} satisfies Messages;
