import type { AuthResponseDto, GameStateDto, RoomDto } from '@chess/shared';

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
  if (path.startsWith('/friends/requests') || path.startsWith('/friends/invitations')) {
    return [] as T;
  }
  if (path.startsWith('/friends')) return { friends: [] } as T;
  if (path.startsWith('/admin/users')) return { items: [], total: 0, page: 1, limit: 20 } as T;
  if (path.startsWith('/admin/audit')) return [] as T;
  if (path.startsWith('/admin/settings')) {
    return { registrationEnabled: true, maintenanceMode: false } as T;
  }
  if (path.startsWith('/admin/stats')) {
    return { totalUsers: 42, activeGames: 3, gamesPlayed: 128, series: [] } as T;
  }
  return {} as T;
}
