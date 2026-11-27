jest.mock('@/auth', () => ({
  CurrentUser: () => () => undefined,
  UseWsAuth: () => () => undefined,
}));

import { WS_EVENTS } from '@chess/shared';
import { BadRequestException } from '@nestjs/common';
import { Socket } from 'socket.io';

import { GameService, GameSnapshot, PresenceService } from '@/game/application';
import { Game, GameId, Player } from '@/game/domain';

import { MakeMoveDto } from './dto';
import { GameGateway } from './game.gateway';
import { GamePresenter } from './game.presenter';

function startedGame(): Game {
  return Game.create(
    GameId.generate(),
    Player.create('white', 'w'),
    Player.create('black', 'b'),
  );
}

function fakeSocket(): { client: Socket; emit: jest.Mock; join: jest.Mock } {
  const emit = jest.fn();
  const join = jest.fn().mockResolvedValue(undefined);
  return { client: { id: 'socket-1', emit, join } as unknown as Socket, emit, join };
}

function setup(): {
  gateway: GameGateway;
  service: {
    getGame: jest.Mock;
    makeMove: jest.Mock;
    snapshot: jest.Mock;
  };
  serverEmit: jest.Mock;
} {
  const service = {
    getGame: jest.fn(),
    makeMove: jest.fn(),
    snapshot: jest.fn(),
  };
  const presence = {
    connected: jest.fn().mockResolvedValue(undefined),
    disconnected: jest.fn().mockResolvedValue(undefined),
    touch: jest.fn().mockResolvedValue(undefined),
  };
  const gateway = new GameGateway(
    service as unknown as GameService,
    presence as unknown as PresenceService,
  );
  const serverEmit = jest.fn();
  const server = { to: jest.fn(() => ({ emit: serverEmit })) };
  (gateway as unknown as { server: typeof server }).server = server;

  return { gateway, service, serverEmit };
}

describe('GameGateway', () => {
  it('broadcasts the state after a move and takes the user from the token', async () => {
    const { gateway, service, serverEmit } = setup();
    const { client } = fakeSocket();
    const game = startedGame();
    const snapshot: GameSnapshot = {
      game,
      isCheck: false,
      isCheckmate: false,
      isDraw: false,
      serverTime: new Date('2026-11-14T12:00:00.000Z'),
    };
    service.makeMove.mockResolvedValue(game);
    service.snapshot.mockReturnValue(snapshot);
    const payload: MakeMoveDto = {
      gameId: game.id,
      move: { from: 'e2', to: 'e4' },
    };

    await gateway.handleMove(client, payload, 'white');

    expect(service.makeMove).toHaveBeenCalledWith(game.id, 'white', payload.move, {
      messageId: undefined,
      halfmove: undefined,
      fenBefore: undefined,
    });
    expect(serverEmit).toHaveBeenCalledWith(
      WS_EVENTS.GAME.STATE,
      GamePresenter.toDto(snapshot),
    );
  });

  it('sends a formatted game error to the client', async () => {
    const { gateway, service } = setup();
    const { client, emit } = fakeSocket();
    service.makeMove.mockRejectedValue(new BadRequestException('Illegal move'));
    const payload: MakeMoveDto = {
      gameId: GameId.generate().value,
      move: { from: 'e2', to: 'e4' },
    };

    await gateway.handleMove(client, payload, 'white');

    expect(emit).toHaveBeenCalledWith(WS_EVENTS.GAME.ERROR, {
      code: 'BAD_REQUEST',
      message: 'Illegal move',
    });
  });

  it('subscribes the socket and sends only the current state on join', async () => {
    const { gateway, service } = setup();
    const { client, emit, join } = fakeSocket();
    const game = startedGame();
    const snapshot: GameSnapshot = {
      game,
      isCheck: false,
      isCheckmate: false,
      isDraw: false,
      serverTime: new Date('2026-11-14T12:00:00.000Z'),
    };
    service.getGame.mockResolvedValue(game);
    service.snapshot.mockReturnValue(snapshot);

    await gateway.handleJoin(client, { gameId: game.id }, 'white');

    expect(join).toHaveBeenCalledWith(`game:${game.id}`);
    expect(emit).toHaveBeenCalledWith(WS_EVENTS.GAME.STATE, GamePresenter.toDto(snapshot));
  });
});
