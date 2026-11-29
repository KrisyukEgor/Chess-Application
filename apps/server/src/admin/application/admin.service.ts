import type {
  AdminSettingsDto,
  AdminStatsDto,
  AdminUserDto,
  AuditLogDto,
} from '@chess/shared';
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  AdminGameTerminatedEvent,
  AdminStatsPeriod,
  AdminUserFilter,
  IAdminRepository,
  UserBlockedEvent,
  UserUnblockedEvent,
} from '@/admin/domain';
import { EVENT_BUS, IEventBus } from '@/shared/application';

import { ADMIN_REPOSITORY } from './constants';

const SETTING_LIMITS: Record<keyof AdminSettingsDto, [number, number]> = {
  maxObservers: [0, 50],
  roomTtlMinutes: [5, 240],
  notificationRetentionDays: [30, 365],
  mailDailyLimit: [10, 1000],
};

@Injectable()
export class AdminService {
  constructor(
    @Inject(ADMIN_REPOSITORY)
    private readonly repository: IAdminRepository,
    @Inject(EVENT_BUS)
    private readonly eventBus: IEventBus,
  ) {}

  public async listUsers(
    filter: AdminUserFilter,
  ): Promise<{ items: AdminUserDto[]; total: number; page: number; pages: number }> {
    const { items, total } = await this.repository.listUsers(filter);
    return {
      items,
      total,
      page: filter.page,
      pages: Math.max(1, Math.ceil(total / filter.limit)),
    };
  }

  public async block(
    actorId: string,
    targetId: string,
    reason: string,
  ): Promise<AdminUserDto> {
    const target = await this.findTarget(actorId, targetId);
    const at = new Date();
    await this.repository.setBlocked(targetId, reason, at);
    await this.repository.revokeSessions(targetId, at);
    const opponents = await this.repository.finishActiveGames(targetId, at);
    await this.repository.removeRooms(targetId);
    await this.repository.removeFriendships(targetId);
    await this.repository.writeAudit(actorId, 'block', targetId, reason);
    await this.eventBus.publish(new UserBlockedEvent(targetId, reason));
    for (const opponentId of opponents) {
      await this.eventBus.publish(new AdminGameTerminatedEvent(targetId, opponentId));
    }
    return { ...target, blockedReason: reason, active: false };
  }

  public async unblock(actorId: string, targetId: string, reason: string): Promise<void> {
    await this.findTarget(actorId, targetId);
    const at = new Date();
    await this.repository.setBlocked(targetId, null, at);
    await this.repository.writeAudit(actorId, 'unblock', targetId, reason);
    await this.eventBus.publish(new UserUnblockedEvent(targetId, reason));
  }

  public async logout(actorId: string, targetId: string, reason: string): Promise<void> {
    await this.findTarget(actorId, targetId);
    await this.repository.revokeSessions(targetId, new Date());
    await this.repository.writeAudit(actorId, 'logout', targetId, reason);
  }

  public async listAudit(page: number, limit: number): Promise<AuditLogDto[]> {
    return this.repository.listAudit(page, limit);
  }

  public getSettings(): Promise<AdminSettingsDto> {
    return this.repository.getSettings();
  }

  public async setSetting(key: keyof AdminSettingsDto, value: number): Promise<void> {
    const [min, max] = SETTING_LIMITS[key];
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new BadRequestException(`Setting ${key} must be between ${min} and ${max}`);
    }
    await this.repository.setSetting(key, value);
  }

  public stats(period: AdminStatsPeriod): Promise<AdminStatsDto> {
    if ('days' in period) {
      if (![7, 30, 90].includes(period.days)) {
        throw new BadRequestException('days must be 7, 30 or 90');
      }
    } else if (period.from > period.to) {
      throw new BadRequestException('from must be before to');
    }
    return this.repository.stats(period);
  }

  private async findTarget(actorId: string, targetId: string): Promise<AdminUserDto> {
    if (actorId === targetId) throw new ForbiddenException('Cannot block yourself');
    const target = await this.repository.findUser(targetId);
    if (!target) throw new NotFoundException('User not found');
    if (target.role === 'admin') throw new ForbiddenException('Cannot block an administrator');
    return target;
  }
}
