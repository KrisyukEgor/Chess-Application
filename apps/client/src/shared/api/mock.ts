import type {
  AdminSettingsDto,
  AdminStatsDto,
  AdminUserDto,
  AdminUserPageDto,
  AuditLogDto,
  AuthResponseDto,
  GameStateDto,
  RoomDto,
} from '@chess/shared';

const MOCK_USER = {
  id: 'mock-user-1',
  email: 'player@chess.local',
  username: 'Grandmaster',
  role: 'admin' as const,
  emailVerified: true,
};

const MOCK_ROOM: RoomDto = {
  id: 'mock-room-1',
  code: 'CHESS1',
  creatorId: MOCK_USER.id,
  creatorColor: 'w',
  allowObservers: true,
  expiresAt: new Date(Date.now() + 3600_000),
  whitePlayerId: MOCK_USER.id,
  blackPlayerId: 'mock-user-2',
  observers: [],
  status: 'in_game',
  gameId: 'mock-game-1',
  timeControl: { minutes: 5, incrementSeconds: 3 },
  createdAt: new Date(),
};

export const MOCK_GAME_STATE: GameStateDto = {
  id: 'mock-game-1',
  lastPly: 2,
  fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
  turn: 'w',
  status: 'in_progress',
  isCheck: false,
  isCheckmate: false,
  isDraw: false,
  winner: null,
  moves: [
    {
      halfmove: 1,
      from: 'e2',
      to: 'e4',
      san: 'e4',
      uci: 'e2e4',
      fenAfter: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
    },
    {
      halfmove: 2,
      from: 'e7',
      to: 'e5',
      san: 'e5',
      uci: 'e7e5',
      fenAfter: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
    },
  ],
  whiteTimeMs: 295000,
  blackTimeMs: 298000,
  serverTime: new Date().toISOString(),
};

const MOCK_ADMIN_USERS: AdminUserDto[] = [
  { id: MOCK_USER.id, username: MOCK_USER.username, role: 'admin', active: true },
  { id: 'mock-user-2', username: 'Anna_K', role: 'player', active: true },
  {
    id: 'mock-user-3',
    username: 'ChessMaster',
    role: 'player',
    active: false,
    blockedReason: 'Нарушение правил чата: спам приглашениями.',
  },
  { id: 'mock-user-4', username: 'PawnStorm', role: 'player', active: true },
  {
    id: 'mock-user-5',
    username: 'rook_and_roll',
    role: 'player',
    active: false,
    blockedReason: 'Многократные оскорбления соперников во время партии.',
  },
  { id: 'mock-user-6', username: 'club_admin', role: 'admin', active: true },
];

const MOCK_ADMIN_AUDIT: AuditLogDto[] = [
  {
    id: 'audit-1',
    actorId: MOCK_USER.id,
    action: 'block',
    targetId: 'mock-user-3',
    reason: 'Нарушение правил чата: спам приглашениями.',
    createdAt: '2026-12-20T18:24:00.000Z',
  },
  {
    id: 'audit-2',
    actorId: MOCK_USER.id,
    action: 'logout',
    targetId: 'mock-user-4',
    createdAt: '2026-12-20T15:02:00.000Z',
  },
  {
    id: 'audit-3',
    actorId: MOCK_USER.id,
    action: 'block',
    targetId: 'mock-user-5',
    reason: 'Многократные оскорбления соперников во время партии.',
    createdAt: '2026-12-19T21:40:00.000Z',
  },
  {
    id: 'audit-4',
    actorId: MOCK_USER.id,
    action: 'unblock',
    targetId: 'mock-user-2',
    reason: 'Проверка завершена, нарушений нет.',
    createdAt: '2026-12-18T10:15:00.000Z',
  },
];

const MOCK_ADMIN_SETTINGS: AdminSettingsDto = {
  maxObservers: 20,
  roomTtlMinutes: 30,
  notificationRetentionDays: 30,
  mailDailyLimit: 300,
};

const MOCK_ADMIN_STATS: AdminStatsDto = { registrations: 48, games: 132, blocked: 2 };

function mockAdminUsers(path: string): AdminUserPageDto {
  const queryString = path.includes('?') ? path.slice(path.indexOf('?') + 1) : '';
  const params = new URLSearchParams(queryString);
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1);
  const search = (params.get('query') ?? '').trim().toLowerCase();
  const blocked = params.get('blocked');
  const filtered = MOCK_ADMIN_USERS.filter((item) => {
    if (search && !item.username.toLowerCase().includes(search)) return false;
    if (blocked === 'true' && item.active) return false;
    if (blocked === 'false' && !item.active) return false;
    return true;
  });
  const limit = 20;
  const start = (page - 1) * limit;
  return {
    items: filtered.slice(start, start + limit),
    total: filtered.length,
    page,
    pages: Math.max(1, Math.ceil(filtered.length / limit)),
  };
}

function mockAdminAudit(path: string): AuditLogDto[] {
  const queryString = path.includes('?') ? path.slice(path.indexOf('?') + 1) : '';
  const params = new URLSearchParams(queryString);
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1);
  const limit = 20;
  const start = (page - 1) * limit;
  return MOCK_ADMIN_AUDIT.slice(start, start + limit);
}

export function mockRefresh(): AuthResponseDto {
  return { accessToken: 'mock-access-token', user: MOCK_USER };
}

export function mockRequest<T>(path: string): T {
  if (path.startsWith('/auth/sessions')) {
    return {
      sessions: [
        {
          id: 'sess-1',
          userAgent: 'Chrome (Mock)',
          ip: '127.0.0.1',
          createdAt: new Date().toISOString(),
          lastUsedAt: new Date().toISOString(),
          current: true,
        },
      ],
    } as T;
  }
  if (path.startsWith('/notifications/unread-count')) return { count: 2 } as T;
  if (path.startsWith('/notifications/settings')) {
    return { friendRequests: true, gameInvites: true, emailDigest: false } as T;
  }
  if (path.startsWith('/notifications')) {
    return { items: [], total: 0, page: 1, limit: 20 } as T;
  }
  if (path.startsWith('/profile/me') || path.startsWith('/profiles/')) {
    return {
      id: MOCK_USER.id,
      username: MOCK_USER.username,
      bio: 'Mock profile for UI testing',
      countryCode: 'RU',
      rating: 1500,
      gamesPlayed: 12,
      wins: 7,
      losses: 3,
      draws: 2,
    } as T;
  }
  if (path === '/countries') {
    return [{ code: 'RU', name: 'Russia' }, { code: 'US', name: 'United States' }] as T;
  }
  if (path.startsWith('/rooms/')) {
    if (path.endsWith('/join') || path.endsWith('/rematch/accept')) {
      return { room: MOCK_ROOM, gameId: MOCK_ROOM.gameId } as T;
    }
    return MOCK_ROOM as T;
  }
  if (path === '/rooms') return MOCK_ROOM as T;
  if (path.startsWith('/games')) {
    return { items: [], total: 0, page: 1, limit: 20 } as T;
  }
  if (path.startsWith('/friends/invitations') && path.includes('direction=incoming')) {
    return [
      {
        id: 'inv-1',
        inviterId: 'mock-user-2',
        inviteeId: MOCK_USER.id,
        color: 'b',
        timeControlMinutes: 5,
        timeControlIncrementSeconds: 3,
        status: 'pending',
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 300000).toISOString(),
        inviterName: 'Anna_K',
      },
      {
        id: 'inv-2',
        inviterId: 'mock-user-4',
        inviteeId: MOCK_USER.id,
        color: 'w',
        timeControlMinutes: 15,
        timeControlIncrementSeconds: 10,
        status: 'pending',
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 300000).toISOString(),
        inviterName: 'PawnStorm',
      },
    ] as T;
  }
  if (path.startsWith('/friends/requests') || path.startsWith('/friends/invitations')) {
    return [] as T;
  }
  if (path.startsWith('/friends')) return { friends: [] } as T;
  if (path.startsWith('/admin/users')) return mockAdminUsers(path) as T;
  if (path.startsWith('/admin/audit')) return mockAdminAudit(path) as T;
  if (path.startsWith('/admin/settings')) return MOCK_ADMIN_SETTINGS as T;
  if (path.startsWith('/admin/stats')) return MOCK_ADMIN_STATS as T;
  return {} as T;
}
