import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter } from 'events';

import { EventHandler, IEventBus } from '@/shared/application/event-bus.interface';
import { IDomainEvent } from '@/shared/domain';

@Injectable()
export class InMemoryEventBus implements IEventBus {
  private readonly emitter = new EventEmitter();
  private readonly logger = new Logger(InMemoryEventBus.name);

  public async publish(event: IDomainEvent): Promise<void> {
    const eventName = event.constructor.name;
    this.logger.debug(`Publishing event: ${eventName} for aggregate: ${event.aggregateId}`);
    this.emitter.emit(eventName, event);
  }

  public async publishAll(events: IDomainEvent[]): Promise<void> {
    for (const event of events) {
      await this.publish(event);
    }
  }

  public subscribe<T extends IDomainEvent>(eventClassName: string, handler: EventHandler<T>): void {
    this.logger.log(`Subscribed handler to event: ${eventClassName}`);
    this.emitter.on(eventClassName, async (event: T) => {
      try {
        await handler(event);
      } catch (error) {
        this.logger.error(`Error handling event "${eventClassName}":`, error);
      }
    });
  }
}

