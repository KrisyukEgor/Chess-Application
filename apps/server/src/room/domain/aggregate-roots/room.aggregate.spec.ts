import { UserId } from '@/auth/domain';
import { GameId } from '@/game/domain';
import { Room, RoomCreationOptions, RoomId } from '@/room/domain';

const options = (overrides: Partial<RoomCreationOptions> = {}): RoomCreationOptions => ({
  creatorColor: 'w',
  rated: false,
  allowObservers: true,
  ...overrides,
});

describe('Room', () => {
  it('generates an 8-character code and seats the creator by chosen color', () => {
    const creator = UserId.generate();
    const room = Room.create(RoomId.generate(), creator, options({ creatorColor: 'b' }));

    expect(room.code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    expect(room.blackPlayerId?.equals(creator)).toBe(true);
    expect(room.whitePlayerId).toBeUndefined();
  });

  it('auto-completes when both seats are occupied', () => {
    const creator = UserId.generate();
    const room = Room.create(RoomId.generate(), creator, options());
    room.occupySeat(UserId.generate(), 'black');

    expect(room.hasBothPlayers).toBe(true);
    expect(room.status).toBe('waiting');
  });

  it('keeps gameId when a player leaves a started room', () => {
    const creator = UserId.generate();
    const guest = UserId.generate();
    const room = Room.create(RoomId.generate(), creator, options());
    room.occupySeat(guest, 'black');
    room.startGame(GameId.generate());

    room.leave(guest);

    expect(room.status).toBe('in_game');
    expect(room.gameId).toBeDefined();
  });

  it('limits observers and rejects them when disabled', () => {
    const room = Room.create(
      RoomId.generate(),
      UserId.generate(),
      options({ allowObservers: false }),
    );
    expect(() => room.occupySeat(UserId.generate(), 'observer')).toThrow();

    const openRoom = Room.create(RoomId.generate(), UserId.generate(), options());
    for (let i = 0; i < 20; i += 1) {
      openRoom.occupySeat(UserId.generate(), 'observer');
    }
    expect(() => openRoom.occupySeat(UserId.generate(), 'observer')).toThrow();
  });

  it('expires waiting rooms after the TTL', () => {
    const createdAt = new Date('2026-01-01T00:00:00.000Z');
    const room = Room.create(RoomId.generate(), UserId.generate(), options(), createdAt);

    room.closeIfExpired(new Date(createdAt.getTime() + 29 * 60_000));
    expect(room.status).toBe('waiting');

    room.closeIfExpired(new Date(createdAt.getTime() + 31 * 60_000));
    expect(room.status).toBe('closed');
  });

  it('swaps colors on rematch acceptance', () => {
    const white = UserId.generate();
    const black = UserId.generate();
    const room = Room.create(RoomId.generate(), white, options());
    room.occupySeat(black, 'black');
    room.startGame(GameId.generate());

    room.requestRematch(white);
    const swapped = room.acceptRematch(black);

    expect(swapped.white.equals(black)).toBe(true);
    expect(swapped.black.equals(white)).toBe(true);
  });
});
