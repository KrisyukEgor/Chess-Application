import { Inject, Injectable, OnModuleInit } from '@nestjs/common';

import {
  AdminGameTerminatedEvent,
  UserBlockedEvent,
  UserUnblockedEvent,
} from '@/admin/domain/events';
import {
  FriendRequestAcceptedEvent,
  FriendRequestSentEvent,
  InvitationAcceptedEvent,
  InvitationSentEvent,
} from '@/friends/domain/events';
import { DrawOfferedEvent, TakebackRequestedEvent } from '@/game/domain/events';
import {
  RematchAcceptedEvent,
  RematchRequestedEvent,
  RoomGameStartedEvent,
} from '@/room/domain/events';
import { EVENT_BUS, IEventBus } from '@/shared/application';

import { NotificationService } from './notification.service';

@Injectable()
export class NotificationEventSubscriber implements OnModuleInit {
  constructor(
    @Inject(EVENT_BUS)
    private readonly eventBus: IEventBus,
    private readonly notifications: NotificationService,
  ) {}

  public onModuleInit(): void {
    this.eventBus.subscribe<FriendRequestSentEvent>(
      FriendRequestSentEvent.name,
      (event) =>
        this.notifications.notify(
          event.addresseeId,
          'friend_request',
          'Заявка в друзья',
          `${event.requesterName} хочет добавить вас в друзья`,
          `friend:${event.aggregateId}`,
        ),
    );

    this.eventBus.subscribe<FriendRequestAcceptedEvent>(
      FriendRequestAcceptedEvent.name,
      (event) =>
        this.notifications.notify(
          event.requesterId,
          'friend_accept',
          'Заявка принята',
          `${event.acceptorName} принял вашу заявку в друзья`,
          `friend-accept:${event.aggregateId}`,
        ),
    );

    this.eventBus.subscribe<InvitationSentEvent>(InvitationSentEvent.name, (event) =>
      this.notifications.notify(
        event.inviteeId,
        'friend_request',
        'Приглашение в игру',
        `${event.inviterName} приглашает вас сыграть`,
        `invitation:${event.aggregateId}`,
      ),
    );

    this.eventBus.subscribe<InvitationAcceptedEvent>(InvitationAcceptedEvent.name, (event) =>
      this.notifications.notify(
        event.inviterId,
        'friend_accept',
        'Приглашение принято',
        `${event.inviteeName} принял приглашение. Код комнаты: ${event.roomCode}`,
        `invitation-accept:${event.aggregateId}`,
      ),
    );

    this.eventBus.subscribe<UserBlockedEvent>(UserBlockedEvent.name, (event) =>
      this.notifications.notify(
        event.aggregateId,
        'admin',
        'Учётная запись заблокирована',
        event.reason,
        `admin:block:${event.aggregateId}`,
      ),
    );

    this.eventBus.subscribe<AdminGameTerminatedEvent>(
      AdminGameTerminatedEvent.name,
      (event) =>
        this.notifications.notify(
          event.opponentId,
          'admin',
          'Партия завершена администратором',
          'Соперник заблокирован, партия завершена',
          `admin-game:${event.aggregateId}:${event.opponentId}`,
        ),
    );

    this.eventBus.subscribe<UserUnblockedEvent>(UserUnblockedEvent.name, (event) =>
      this.notifications.notify(
        event.aggregateId,
        'admin',
        'Учётная запись разблокирована',
        event.reason,
        `admin:unblock:${event.aggregateId}`,
      ),
    );

    this.eventBus.subscribe<RoomGameStartedEvent>(RoomGameStartedEvent.name, async (event) => {
      if (!event.whitePlayerId || !event.blackPlayerId) return;
      await Promise.all([
        this.notifications.notify(
          event.whitePlayerId,
          'game_start',
          'Партия началась',
          'Ваша партия началась',
          `game-start:${event.aggregateId}`,
        ),
        this.notifications.notify(
          event.blackPlayerId,
          'game_start',
          'Партия началась',
          'Ваша партия началась',
          `game-start:${event.aggregateId}`,
        ),
      ]);
    });

    this.eventBus.subscribe<RematchRequestedEvent>(RematchRequestedEvent.name, (event) =>
      this.notifications.notify(
        event.opponentId,
        'rematch',
        'Предложение реванша',
        'Соперник предлагает реванш',
        `rematch:${event.aggregateId}`,
      ),
    );

    this.eventBus.subscribe<RematchAcceptedEvent>(RematchAcceptedEvent.name, (event) =>
      this.notifications.notify(
        event.requesterId,
        'rematch',
        'Реванш принят',
        'Соперник принял реванш',
        `rematch-accept:${event.aggregateId}`,
      ),
    );

    this.eventBus.subscribe<DrawOfferedEvent>(DrawOfferedEvent.name, (event) =>
      this.notifications.notify(
        event.opponentId,
        'draw',
        'Предложение ничьи',
        'Соперник предлагает ничью',
        `draw:${event.aggregateId}`,
      ),
    );

    this.eventBus.subscribe<TakebackRequestedEvent>(TakebackRequestedEvent.name, (event) =>
      this.notifications.notify(
        event.opponentId,
        'takeback',
        'Запрос отмены хода',
        'Соперник просит отменить ход',
        `takeback:${event.aggregateId}`,
      ),
    );
  }
}
