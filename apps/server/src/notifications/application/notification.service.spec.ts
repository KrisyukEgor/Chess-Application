import { ForbiddenException } from '@nestjs/common';

import type {
  INotificationRepository,
  NotificationRecord,
  NotificationSettingsMap,
} from '@/notifications/domain';

import { NotificationService } from './notification.service';

class FakeRepository implements INotificationRepository {
  public readonly records: NotificationRecord[] = [];
  public settings: NotificationSettingsMap = {
    friend_request: true,
    friend_accept: true,
    game_start: true,
    draw: true,
    takeback: true,
    rematch: true,
    admin: true,
  };

  public async list() {
    return { items: [], total: 0 };
  }

  public async findById(id: string) {
    return this.records.find((record) => record.id === id) ?? null;
  }

  public async unreadCount() {
    return this.records.filter((record) => !record.readAt).length;
  }

  public async create(record: NotificationRecord) {
    if (
      record.key &&
      this.records.some((item) => item.userId === record.userId && item.key === record.key)
    ) {
      return;
    }
    this.records.push(record);
  }

  public async markRead(id: string, at: Date) {
    const record = await this.findById(id);
    if (record) record.readAt = at;
  }

  public async markAllRead(_userId: string, at: Date) {
    this.records.forEach((record) => (record.readAt = at));
  }

  public async remove(id: string) {
    const index = this.records.findIndex((record) => record.id === id);
    if (index >= 0) this.records.splice(index, 1);
  }

  public async getSettings() {
    return this.settings;
  }

  public async setSetting(
    _userId: string,
    type: keyof NotificationSettingsMap,
    enabled: boolean,
  ) {
    this.settings[type] = enabled;
  }

  public async deleteOlderThan() {
    return 0;
  }
}

describe('NotificationService', () => {
  it('Создаёт уведомление и не дублирует по ключу', async () => {
    const repository = new FakeRepository();
    const service = new NotificationService(repository);

    await service.notify('u1', 'friend_request', 'Заявка', 'Текст', 'friend:u2:u1');
    await service.notify('u1', 'friend_request', 'Заявка', 'Текст', 'friend:u2:u1');

    expect(repository.records).toHaveLength(1);
    expect(await service.unreadCount('u1')).toBe(1);
  });

  it('Один ключ у разных пользователей создаёт два уведомления', async () => {
    const repository = new FakeRepository();
    const service = new NotificationService(repository);

    await service.notify('u1', 'game_start', 'Старт', 'Текст', 'game-start:g1');
    await service.notify('u2', 'game_start', 'Старт', 'Текст', 'game-start:g1');

    expect(repository.records).toHaveLength(2);
  });

  it('Не создаёт уведомление, если тип выключен', async () => {
    const repository = new FakeRepository();
    repository.settings.draw = false;
    const service = new NotificationService(repository);

    await service.notify('u1', 'draw', 'Ничья', 'Текст');

    expect(repository.records).toHaveLength(0);
  });

  it('Не отдаёт чужое уведомление', async () => {
    const repository = new FakeRepository();
    const service = new NotificationService(repository);
    await service.notify('u1', 'admin', 'Блок', 'Текст', 'admin:1');
    const id = repository.records[0].id;

    await expect(service.read('u2', id)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.remove('u2', id)).rejects.toBeInstanceOf(ForbiddenException);
  });
});
