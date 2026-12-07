export const ROUTES = {
  home: '/',
  login: '/login',
  register: '/register',
  confirmEmail: '/confirm-email',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  privacy: '/privacy',
  room: '/room',
  roomDetail: (id: string) => `/room/${id}`,
  history: '/history',
  historyDetail: (id: string) => `/history/${id}`,
  friends: '/friends',
  profile: '/profile',
  publicProfile: (id: string) => `/profiles/${id}`,
  admin: '/admin',
  notifications: '/notifications',
} as const;

