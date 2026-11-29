import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import {
  FriendInvitation,
  FriendRequest,
  IFriendRepository,
  InvitationAcceptedEvent,
  InvitationDirection,
  InvitationSentEvent,
  RequestDirection,
} from '@/friends/domain';
import type { IEventBus } from '@/shared/application';
import type { IDomainEvent } from '@/shared/domain';

import { FriendService } from './friend.service';
import type { IHistoryClient } from './history-client.interface';
import type { IRoomClient, RoomRef } from './room-client.interface';
import type { IUserDirectory } from './user-directory.interface';

class FakeRepository implements IFriendRepository {
  public readonly requests: FriendRequest[] = [];
  public readonly invitations: FriendInvitation[] = [];
  public readonly friendships = new Set<string>();
  public readonly blocks = new Set<string>();

  private pair(a: string, b: string): string {
    return `${a}:${b}`;
  }

  public async findRequestById(id: string): Promise<FriendRequest | null> {
    return this.requests.find((request) => request.id === id) ?? null;
  }

  public async findRequestBetween(
    requesterId: string,
    addresseeId: string,
  ): Promise<FriendRequest | null> {
    return (
      this.requests.find(
        (request) =>
          request.requesterId === requesterId && request.addresseeId === addresseeId,
      ) ?? null
    );
  }

  public async listRequests(
    userId: string,
    direction: RequestDirection,
  ): Promise<FriendRequest[]> {
    return this.requests.filter((request) =>
      direction === 'incoming'
        ? request.addresseeId === userId
        : request.requesterId === userId,
    );
  }

  public async countOutgoing(userId: string): Promise<number> {
    return this.requests.filter(
      (request) => request.requesterId === userId && request.status === 'pending',
    ).length;
  }

  public async saveRequest(request: FriendRequest): Promise<void> {
    const index = this.requests.findIndex((item) => item.id === request.id);
    if (index < 0) this.requests.push(request);
    else this.requests[index] = request;
  }

  public async areFriends(userId: string, friendId: string): Promise<boolean> {
    return this.friendships.has(this.pair(userId, friendId));
  }

  public async listFriendIds(userId: string): Promise<string[]> {
    return [...this.friendships]
      .filter((key) => key.startsWith(`${userId}:`))
      .map((key) => key.split(':')[1]);
  }

  public async addFriendship(userId: string, friendId: string): Promise<void> {
    this.friendships.add(this.pair(userId, friendId));
  }

  public async removeFriendship(userId: string, friendId: string): Promise<void> {
    this.friendships.delete(this.pair(userId, friendId));
  }

  public async removeRequestsBetween(userId: string, otherId: string): Promise<void> {
    this.requests.splice(
      0,
      this.requests.length,
      ...this.requests.filter(
        (request) =>
          !(
            (request.requesterId === userId && request.addresseeId === otherId) ||
            (request.requesterId === otherId && request.addresseeId === userId)
          ),
      ),
    );
  }

  public async isBlocked(userId: string, blockedId: string): Promise<boolean> {
    return this.blocks.has(this.pair(userId, blockedId));
  }

  public async listBlockedIds(userId: string): Promise<string[]> {
    return [...this.blocks]
      .filter((key) => key.startsWith(`${userId}:`))
      .map((key) => key.split(':')[1]);
  }

  public async block(userId: string, blockedId: string): Promise<void> {
    this.blocks.add(this.pair(userId, blockedId));
  }

  public async unblock(userId: string, blockedId: string): Promise<void> {
    this.blocks.delete(this.pair(userId, blockedId));
  }

  public async findInvitationById(id: string): Promise<FriendInvitation | null> {
    return this.invitations.find((item) => item.id === id) ?? null;
  }

  public async findInvitationBetween(
    inviterId: string,
    inviteeId: string,
  ): Promise<FriendInvitation | null> {
    return (
      this.invitations.find(
        (item) => item.inviterId === inviterId && item.inviteeId === inviteeId,
      ) ?? null
    );
  }

  public async listInvitations(
    userId: string,
    direction: InvitationDirection,
  ): Promise<FriendInvitation[]> {
    return this.invitations.filter(
      (item) =>
        item.status === 'pending' &&
        !item.isExpired() &&
        (direction === 'incoming' ? item.inviteeId === userId : item.inviterId === userId),
    );
  }

  public async saveInvitation(invitation: FriendInvitation): Promise<void> {
    const index = this.invitations.findIndex((item) => item.id === invitation.id);
    if (index < 0) this.invitations.push(invitation);
    else this.invitations[index] = invitation;
  }

  public async deleteInvitationsBetween(userId: string, otherId: string): Promise<void> {
    this.invitations.splice(
      0,
      this.invitations.length,
      ...this.invitations.filter(
        (item) =>
          !(
            (item.inviterId === userId && item.inviteeId === otherId) ||
            (item.inviterId === otherId && item.inviteeId === userId)
          ),
      ),
    );
  }
}

const users: IUserDirectory = {
  search: async (prefix, limit, excludeIds) =>
    [
      { id: 'u2', username: 'alice', online: true, inGame: true },
      { id: 'u3', username: 'alicia', online: false, inGame: false },
    ].filter((entry) => !excludeIds.includes(entry.id) && entry.username.startsWith(prefix))
      .slice(0, limit),
  displayNames: async (ids) => Object.fromEntries(ids.map((id) => [id, `name-${id}`])),
  onlineByIds: async (ids) => Object.fromEntries(ids.map((id) => [id, true])),
  inGameByIds: async (ids) => Object.fromEntries(ids.map((id) => [id, true])),
  isVisible: async () => true,
};

const history: IHistoryClient = {
  listWithOpponent: async () => [],
};

const eventBus = {
  publish: async () => undefined,
  publishAll: async () => undefined,
  subscribe: () => undefined,
} as unknown as IEventBus;

const rooms: IRoomClient = {
  createRoom: async (): Promise<RoomRef> => ({ id: 'room-1', code: 'ABC123' }),
  joinRoom: async () => undefined,
};

const befriend = async (repository: FakeRepository): Promise<void> => {
  await repository.addFriendship('u1', 'u2');
  await repository.addFriendship('u2', 'u1');
};

describe('FriendService', () => {
  it('Отправляет заявку и запрещает дубль', async () => {
    const repository = new FakeRepository();
    const service = new FriendService(repository, users, history, eventBus, rooms);

    const request = await service.sendRequest('u1', 'u2');
    expect(request.status).toBe('pending');
    expect(request.requesterName).toBe('name-u1');
    await expect(service.sendRequest('u1', 'u2')).rejects.toBeInstanceOf(ConflictException);
  });

  it('Запрещает заявку самому себе', async () => {
    const service = new FriendService(new FakeRepository(), users, history, eventBus, rooms);
    await expect(service.sendRequest('u1', 'u1')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('Принятие создаёт дружбу в обе стороны', async () => {
    const repository = new FakeRepository();
    const service = new FriendService(repository, users, history, eventBus, rooms);
    const request = await service.sendRequest('u1', 'u2');

    await expect(service.acceptRequest('u1', request.id)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await service.acceptRequest('u2', request.id);

    expect(await repository.areFriends('u1', 'u2')).toBe(true);
    expect(await repository.areFriends('u2', 'u1')).toBe(true);
    expect(repository.requests).toHaveLength(0);
  });

  it('Удаление друга и блокировка снимают дружбу', async () => {
    const repository = new FakeRepository();
    const service = new FriendService(repository, users, history, eventBus, rooms);
    const request = await service.sendRequest('u1', 'u2');
    await service.acceptRequest('u2', request.id);

    await service.removeFriend('u1', 'u2');
    expect(await repository.areFriends('u1', 'u2')).toBe(false);

    await repository.addFriendship('u1', 'u2');
    await service.block('u1', 'u2');
    expect(await repository.isBlocked('u1', 'u2')).toBe(true);
    expect(await repository.areFriends('u1', 'u2')).toBe(false);
    await service.unblock('u1', 'u2');
    expect(await repository.isBlocked('u1', 'u2')).toBe(false);
  });

  it('Проверяет длину поиска и excludes себя', async () => {
    const service = new FriendService(new FakeRepository(), users, history, eventBus, rooms);
    await expect(service.search('u1', 'a')).rejects.toBeInstanceOf(BadRequestException);

    const result = await service.search('u1', 'al');
    expect(result.items.map((item) => item.id)).toEqual(['u2', 'u3']);
    expect(result.items[0].online).toBe(true);
  });

  it('Отдаёт партии друга и закрывает чужой доступ', async () => {
    const repository = new FakeRepository();
    const service = new FriendService(repository, users, history, eventBus, rooms);
    await expect(service.friendGames('u1', 'u2')).rejects.toBeInstanceOf(NotFoundException);

    await repository.addFriendship('u1', 'u2');
    await expect(service.friendGames('u1', 'u2')).resolves.toEqual([]);
  });

  it('Приглашение доступно только друзьям, дубль и блокировка запрещены', async () => {
    const repository = new FakeRepository();
    const service = new FriendService(repository, users, history, eventBus, rooms);

    await expect(service.sendInvitation('u1', 'u2', 'w')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await befriend(repository);
    await repository.block('u2', 'u1');
    await expect(service.sendInvitation('u1', 'u2', 'w')).rejects.toBeInstanceOf(
      ConflictException,
    );
    await repository.unblock('u2', 'u1');

    const invitation = await service.sendInvitation('u1', 'u2', 'w', {
      minutes: 10,
      incrementSeconds: 5,
    });
    expect(invitation.color).toBe('w');
    expect(invitation.timeControlMinutes).toBe(10);
    expect(invitation.status).toBe('pending');
    await expect(service.sendInvitation('u2', 'u1', 'b')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('Истёкшее приглашение недоступно и не мешает новому', async () => {
    const repository = new FakeRepository();
    const service = new FriendService(repository, users, history, eventBus, rooms);
    await befriend(repository);
    await repository.saveInvitation(
      FriendInvitation.restore('expired', {
        inviterId: 'u1',
        inviteeId: 'u2',
        color: 'w',
        status: 'pending',
        createdAt: new Date(Date.now() - 10 * 60_000),
        expiresAt: new Date(Date.now() - 60_000),
      }),
    );

    await expect(service.acceptInvitation('u2', 'expired')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.listInvitations('u2', 'incoming')).resolves.toEqual([]);

    const fresh = await service.sendInvitation('u1', 'u2', 'w');
    expect(fresh.id).not.toBe('expired');
    expect(new Date(fresh.expiresAt).getTime() - Date.now()).toBeGreaterThan(4 * 60_000);
  });

  it('Чужое приглашение и неверная роль закрыты', async () => {
    const repository = new FakeRepository();
    const service = new FriendService(repository, users, history, eventBus, rooms);
    await befriend(repository);
    const invitation = await service.sendInvitation('u1', 'u2', 'w');

    await expect(service.acceptInvitation('u3', invitation.id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.cancelInvitation('u3', invitation.id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.acceptInvitation('u1', invitation.id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.declineInvitation('u3', invitation.id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('Принятие создаёт комнату пригласившему, сажает обоих и публикует события', async () => {
    const repository = new FakeRepository();
    const createRoom = jest.fn(async (): Promise<RoomRef> => ({ id: 'room-1', code: 'ABC123' }));
    const joinRoom = jest.fn(async () => undefined);
    const roomClient: IRoomClient = { createRoom, joinRoom };
    const published: IDomainEvent[] = [];
    const recordingBus = {
      publish: async (event: IDomainEvent) => {
        published.push(event);
      },
      publishAll: async (events: IDomainEvent[]) => {
        published.push(...events);
      },
      subscribe: () => undefined,
    } as unknown as IEventBus;
    const service = new FriendService(repository, users, history, recordingBus, roomClient);
    await befriend(repository);

    const sent = await service.sendInvitation('u1', 'u2', 'w', {
      minutes: 10,
      incrementSeconds: 5,
    });
    expect(published[0]).toBeInstanceOf(InvitationSentEvent);
    expect((published[0] as InvitationSentEvent).inviteeId).toBe('u2');

    const accepted = await service.acceptInvitation('u2', sent.id);
    expect(createRoom).toHaveBeenCalledWith('u1', {
      creatorColor: 'w',
      timeControl: { minutes: 10, incrementSeconds: 5 },
      allowObservers: false,
    });
    expect(joinRoom).toHaveBeenCalledWith('room-1', 'u2', 'black');
    expect(accepted.status).toBe('accepted');
    expect(accepted.roomId).toBe('room-1');
    expect(accepted.roomCode).toBe('ABC123');
    expect(published[1]).toBeInstanceOf(InvitationAcceptedEvent);

    const reversed = await service.sendInvitation('u1', 'u2', 'b');
    await service.acceptInvitation('u2', reversed.id);
    expect(createRoom).toHaveBeenLastCalledWith('u1', {
      creatorColor: 'b',
      allowObservers: false,
    });
    expect(joinRoom).toHaveBeenLastCalledWith('room-1', 'u2', 'white');
  });

  it('Отклонение и отмена меняют статус приглашения', async () => {
    const repository = new FakeRepository();
    const service = new FriendService(repository, users, history, eventBus, rooms);
    await befriend(repository);

    const first = await service.sendInvitation('u1', 'u2', 'w');
    expect((await service.declineInvitation('u2', first.id)).status).toBe('declined');
    const second = await service.sendInvitation('u1', 'u2', 'b');
    expect((await service.cancelInvitation('u1', second.id)).status).toBe('cancelled');
    await expect(service.acceptInvitation('u2', second.id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
