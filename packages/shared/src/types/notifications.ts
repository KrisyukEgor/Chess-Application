export type NotificationType =
  | 'friend_request'
  | 'friend_accept'
  | 'game_start'
  | 'draw'
  | 'takeback'
  | 'rematch'
  | 'admin';

export interface NotificationDto {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export interface NotificationPageDto {
  items: NotificationDto[];
  total: number;
}

export type NotificationSettingsDto = Record<NotificationType, boolean>;
