import { FriendRequestSentEvent } from '@/friends/domain/events';
import type { EventHandler, IEventBus } from '@/shared/application';
import type { IDomainEvent } from '@/shared/domain';

import { NotificationService } from './notification.service';
import { NotificationEventSubscriber } from './notification.subscriber';

describe('NotificationEventSubscriber', () => {
  it('Подписывается на доменные события и создаёт уведомление', async () => {
    const handlers = new Map<string, EventHandler>();
    const eventBus = {
      subscribe: (name: string, handler: EventHandler) => handlers.set(name, handler),
      publish: async () => undefined,
      publishAll: async () => undefined,
    } as unknown as IEventBus;
    const notify = jest.fn().mockResolvedValue(undefined);
    const service = { notify } as unknown as NotificationService;

    new NotificationEventSubscriber(eventBus, service).onModuleInit();
    expect(handlers.has(FriendRequestSentEvent.name)).toBe(true);

    const event = new FriendRequestSentEvent('r1', 'u1', 'u2', 'Alice');
    await handlers.get(FriendRequestSentEvent.name)!(event as IDomainEvent);

    expect(notify).toHaveBeenCalledWith(
      'u2',
      'friend_request',
      'Заявка в друзья',
      'Alice хочет добавить вас в друзья',
      'friend:r1',
    );
  });
});
