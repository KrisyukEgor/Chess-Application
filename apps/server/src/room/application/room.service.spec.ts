import { BadRequestException, ForbiddenException } from '@nestjs/common';

import { UserId } from '@/auth/domain';
import { GameId } from '@/game/domain';
import { GameClientGameOptions, IGameClient, RoomService } from '@/room/application';
import { IRoomRepository, Room, RoomCode, RoomId } from '@/room/domain';
import { IEventBus, ISettingsProvider } from '@/shared/application';

class FakeRoomRepository implements IRoomRepository {
  public readonly rooms = new Map<string, Room>();
  public readonly activeGameUsers = new Set<string>();
  public readonly closedFor: string[] = [];

  public async findById(id: RoomId): Promise<Room | null> {
    return this.rooms.get(id.value) ?? null;
  }

  public async findByCode(code: RoomCode): Promise<Room | null> {
    return [...this.rooms.values()].find((room) => room.code === code.code) ?? null;
  }

  public async hasWaitingRoom(userId: UserId): Promise<boolean> {
    return [...this.rooms.values()].some(
      (room) => room.creatorId.equals(userId) && room.status === 'waiting',
    );
  }

  public async hasActiveGame(userId: UserId): Promise<boolean> {
    return this.activeGameUsers.has(userId.value);
  }

  public async closeWaitingRooms(userId: UserId): Promise<void> {
    this.closedFor.push(userId.value);
    for (const room of this.rooms.values()) {
      if (room.creatorId.equals(userId) && room.status === 'waiting') {
        room.cancel();
      }
    }
  }

  public async save(room: Room): Promise<void> {
    this.rooms.set(room.id, room);
  }

  public async delete(id: RoomId): Promise<void> {
    this.rooms.delete(id.value);
  }
}

class FakeGameClient implements IGameClient {
  public calls: Array<{ white: string; black: string; options: GameClientGameOptions }> = [];
  public finished = true;

  public async createGameWithPlayers(
    whitePlayerId: string,
    blackPlayerId: string,
    options: GameClientGameOptions,
  ): Promise<{ gameId: string }> {
    this.calls.push({ white: whitePlayerId, black: blackPlayerId, options });
    return { gameId: GameId.generate().value };
  }

  public async isGameFinished(): Promise<boolean> {
    return this.finished;
  }
}

class FakeEventBus implements IEventBus {
  public async publish(): Promise<void> {}
  public async publishAll(): Promise<void> {}
  public subscribe(): void {}
}

describe('RoomService', () => {
  const creator = UserId.generate().value;
  const guest = UserId.generate().value;

  function setup() {
    const repository = new FakeRoomRepository();
    const gameClient = new FakeGameClient();
    const service = new RoomService(repository, gameClient, new FakeEventBus());
    return { service, repository, gameClient };
  }

  const creationOptions = { creatorColor: 'w' as const, allowObservers: true };

  it('creates a room and starts a game when the second player joins', async () => {
    const { service, gameClient } = setup();
    const room = await service.createRoom(creator, creationOptions);

    const result = await service.joinRoom(room.code, guest, 'black');

    expect(result.gameId).toBeDefined();
    expect(result.room.status).toBe('in_game');
    expect(gameClient.calls).toHaveLength(1);
    expect(gameClient.calls[0].white).toBe(creator);
    expect(gameClient.calls[0].black).toBe(guest);
  });

  it('limits observers by the admin setting', async () => {
    const repository = new FakeRoomRepository();
    const settings = {
      get: async (key: string) => (key === 'maxObservers' ? 1 : 30),
    } as unknown as ISettingsProvider;
    const service = new RoomService(
      repository,
      new FakeGameClient(),
      new FakeEventBus(),
      settings,
    );
    const room = await service.createRoom(creator, creationOptions);

    await service.joinRoom(room.code, UserId.generate().value, 'observer');
    await expect(
      service.joinRoom(room.code, UserId.generate().value, 'observer'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses cancellation to a non-creator', async () => {
    const { service } = setup();
    const room = await service.createRoom(creator, creationOptions);

    await expect(service.cancelRoom(room.id, guest)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('запрещает вторую ожидающую комнату одного создателя', async () => {
    const { service } = setup();
    await service.createRoom(creator, creationOptions);

    await expect(service.createRoom(creator, creationOptions)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('запрещает вход в комнату при активной игре пользователя', async () => {
    const { service, repository } = setup();
    const room = await service.createRoom(creator, creationOptions);
    repository.activeGameUsers.add(guest);

    await expect(service.joinRoom(room.code, guest, 'black')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('запрещает создавать комнату при активной игре', async () => {
    const { service, repository } = setup();
    repository.activeGameUsers.add(creator);

    await expect(service.createRoom(creator, creationOptions)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('при старте игры закрывает ожидающую комнату присоединившегося игрока', async () => {
    const { service, repository } = setup();
    const ownRoom = await service.createRoom(guest, creationOptions);
    const room = await service.createRoom(creator, creationOptions);

    const result = await service.joinRoom(room.code, guest, 'black');

    expect(result.gameId).toBeDefined();
    expect(result.room.status).toBe('in_game');
    expect(ownRoom.status).toBe('closed');
    expect(repository.closedFor).toContain(guest);
  });

  it('creates the rematch with swapped colors', async () => {
    const { service, gameClient } = setup();
    const room = await service.createRoom(creator, creationOptions);
    await service.joinRoom(room.id, guest, 'black');

    await service.requestRematch(room.id, creator);
    const { gameId } = await service.acceptRematch(room.id, guest);

    expect(gameId).toBeDefined();
    expect(gameClient.calls[1].white).toBe(guest);
    expect(gameClient.calls[1].black).toBe(creator);
  });
});
