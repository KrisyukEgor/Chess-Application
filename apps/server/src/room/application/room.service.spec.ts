import { ForbiddenException } from '@nestjs/common';

import { UserId } from '@/auth/domain';
import { GameId } from '@/game/domain';
import { GameClientGameOptions, IGameClient, RoomService } from '@/room/application';
import { IRoomRepository, Room, RoomCode, RoomId } from '@/room/domain';
import { IEventBus } from '@/shared/application';

class FakeRoomRepository implements IRoomRepository {
  public readonly rooms = new Map<string, Room>();

  public async findById(id: RoomId): Promise<Room | null> {
    return this.rooms.get(id.value) ?? null;
  }

  public async findByCode(code: RoomCode): Promise<Room | null> {
    return [...this.rooms.values()].find((room) => room.code === code.code) ?? null;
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

  const creationOptions = { creatorColor: 'w' as const, rated: false, allowObservers: true };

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

  it('refuses cancellation to a non-creator', async () => {
    const { service } = setup();
    const room = await service.createRoom(creator, creationOptions);

    await expect(service.cancelRoom(room.id, guest)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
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
