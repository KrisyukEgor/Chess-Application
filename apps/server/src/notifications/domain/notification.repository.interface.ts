import type { NotificationDto, NotificationType } from '@chess/shared';

export interface NotificationRecord {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  key?: string;
  readAt?: Date;
  createdAt: Date;
}

export type NotificationSettingsMap = Record<NotificationType, boolean>;

export interface INotificationRepository {
  list(userId: string, page: number, limit: number): Promise<{ items: NotificationDto[]; total: number }>;
  findById(id: string): Promise<NotificationRecord | null>;
  unreadCount(userId: string): Promise<number>;
  create(record: NotificationRecord): Promise<void>;
  markRead(id: string, at: Date): Promise<void>;
  markAllRead(userId: string, at: Date): Promise<void>;
  remove(id: string): Promise<void>;
  getSettings(userId: string): Promise<NotificationSettingsMap>;
  setSetting(userId: string, type: NotificationType, enabled: boolean): Promise<void>;
  deleteOlderThan(before: Date): Promise<number>;
}
