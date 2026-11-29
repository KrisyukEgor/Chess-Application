export interface AdminUserDto {
  id: string;
  username: string;
  email?: string;
  role: 'player' | 'admin';
  blockedReason?: string;
  active: boolean;
}

export interface AdminUserPageDto {
  items: AdminUserDto[];
  total: number;
  page: number;
  pages: number;
}

export interface AuditLogDto {
  id: string;
  actorId: string;
  action: string;
  targetId?: string;
  reason?: string;
  createdAt: string;
}

export interface AdminSettingsDto {
  maxObservers: number;
  roomTtlMinutes: number;
  notificationRetentionDays: number;
  mailDailyLimit: number;
}

export interface AdminStatsDto {
  registrations: number;
  games: number;
  blocked: number;
}
