import { IDomainEvent } from './domain-event.base';
import { Entity } from './entity.base';

export abstract class AggregateRoot<T, ID = string> extends Entity<T, ID> {
  private _domainEvents: IDomainEvent[] = [];

  get domainEvents(): IDomainEvent[] {
    return [...this._domainEvents];
  }

  protected addDomainEvent(domainEvent: IDomainEvent): void {
    this._domainEvents.push(domainEvent);
  }

  public clearEvents(): void {
    this._domainEvents = [];
  }
}
