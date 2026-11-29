import type { AdminSettingsDto, AdminUserDto } from '@chess/shared';
import { BadRequestException, ForbiddenException } from '@nestjs/common';

import type { AdminStatsPeriod, IAdminRepository } from '@/admin/domain';
import type { IEventBus } from '@/shared/application';

import { AdminService } from './admin.service';

class FakeRepository implements IAdminRepository {
  public readonly calls: string[] = [];
  public readonly periods: AdminStatsPeriod[] = [];
  public target: AdminUserDto = {
    id: 'target',
    username: 'player',
    role: 'player',
    active: true,
  };

  public async listUsers() {
    return { items: [this.target], total: 1 };
  }

  public async findUser() {
    return this.target;
  }

  public async setBlocked() {
    this.calls.push('blocked');
  }

  public async revokeSessions() {
    this.calls.push('sessions');
  }

  public async finishActiveGames() {
    this.calls.push('game');
    return [];
  }

  public async removeRooms() {
    this.calls.push('rooms');
  }

  public async removeFriendships() {
    this.calls.push('friends');
  }

  public async writeAudit() {
    this.calls.push('audit');
  }

  public async listAudit() {
    return [];
  }

  public async getSettings(): Promise<AdminSettingsDto> {
    return {
      maxObservers: 20,
      roomTtlMinutes: 30,
      notificationRetentionDays: 30,
      mailDailyLimit: 300,
    };
  }

  public async setSetting() {
    this.calls.push('setting');
  }

  public async stats(period: AdminStatsPeriod) {
    this.periods.push(period);
    return { registrations: 1, games: 2, blocked: 0 };
  }
}

const eventBus = {
  publish: async () => undefined,
  publishAll: async () => undefined,
  subscribe: () => undefined,
} as unknown as IEventBus;

describe('AdminService', () => {
  it('Блокировка выполняет все побочные эффекты и пишет аудит', async () => {
    const repository = new FakeRepository();
    const result = await new AdminService(repository, eventBus).block('admin', 'target', 'spam');

    expect(result.active).toBe(false);
    expect(repository.calls).toEqual([
      'blocked',
      'sessions',
      'game',
      'rooms',
      'friends',
      'audit',
    ]);
  });

  it('Запрещает блокировать себя и админа, проверяет период статистики', async () => {
    const repository = new FakeRepository();
    const service = new AdminService(repository, eventBus);

    await expect(service.block('admin', 'admin', 'x')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    repository.target.role = 'admin';
    await expect(service.block('admin', 'target', 'x')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    repository.target.role = 'player';
    expect(() => service.stats({ days: 14 })).toThrow(BadRequestException);
    await expect(service.unblock('admin', 'missing', 'x')).resolves.toBeUndefined();
  });

  it('Принимает период статистики days или from/to', async () => {
    const repository = new FakeRepository();
    const service = new AdminService(repository, eventBus);
    const from = new Date('2026-11-01T00:00:00.000Z');
    const to = new Date('2026-11-29T00:00:00.000Z');

    await service.stats({ days: 30 });
    await service.stats({ from, to });

    expect(repository.periods).toEqual([{ days: 30 }, { from, to }]);
    expect(() => service.stats({ from: to, to: from })).toThrow(BadRequestException);
  });

  it('Проверяет пределы настроек', async () => {
    const service = new AdminService(new FakeRepository(), eventBus);
    await expect(service.setSetting('maxObservers', 51)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(service.setSetting('roomTtlMinutes', 30)).resolves.toBeUndefined();
  });
});
