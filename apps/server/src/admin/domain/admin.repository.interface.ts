import type {
  AdminSettingsDto,
  AdminStatsDto,
  AdminUserDto,
  AuditLogDto,
} from '@chess/shared';

export interface AdminUserFilter {
  query?: string;
  blocked?: boolean;
  page: number;
  limit: number;
}

export type AdminStatsPeriod = { days: number } | { from: Date; to: Date };

export interface IAdminRepository {
  listUsers(filter: AdminUserFilter): Promise<{ items: AdminUserDto[]; total: number }>;
  findUser(id: string): Promise<AdminUserDto | null>;
  setBlocked(id: string, reason: string | null, at: Date): Promise<void>;
  revokeSessions(id: string, at: Date): Promise<void>;
  finishActiveGames(id: string, at: Date): Promise<string[]>;
  removeRooms(id: string): Promise<void>;
  removeFriendships(id: string): Promise<void>;
  writeAudit(actorId: string, action: string, targetId: string, reason: string): Promise<void>;
  listAudit(page: number, limit: number): Promise<AuditLogDto[]>;
  getSettings(): Promise<AdminSettingsDto>;
  setSetting(key: keyof AdminSettingsDto, value: number): Promise<void>;
  stats(period: AdminStatsPeriod): Promise<AdminStatsDto>;
}
