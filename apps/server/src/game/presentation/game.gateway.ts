import { WS_EVENTS } from '@chess/shared';
import { UsePipes, ValidationPipe } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

import { GameService } from '@/game/application';
import {
  JoinGameDto,
  MakeMoveDto,
  ResignDto,
} from '@/game/presentation/dto';
import { GamePresenter } from '@/game/presentation/game.presenter';

@UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
@WebSocketGateway({
  namespace: '/game',
})
export class GameGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  private readonly server: Server;

  constructor(private readonly gameService: GameService) {}

  public handleConnection(client: Socket): void {
    console.log(`[GameGateway] Client connected: ${client.id}`);
  }

  public handleDisconnect(client: Socket): void {
    console.log(`[GameGateway] Client disconnected: ${client.id}`);
  }

  @SubscribeMessage(WS_EVENTS.GAME.JOIN)
  public async handleJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: JoinGameDto,
  ): Promise<void> {
    const room = `game:${payload.gameId}`;
    await client.join(room);

    let game = await this.gameService.getGame(payload.gameId);

    if (game.whitePlayer.userId !== payload.userId && !game.blackPlayer) {
      game = await this.gameService.joinGame(payload.gameId, payload.userId);
    }

    const state = GamePresenter.toDto(game);
    this.server.to(room).emit(WS_EVENTS.GAME.STATE, state);
  }

  @SubscribeMessage(WS_EVENTS.GAME.MOVE)
  public async handleMove(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: MakeMoveDto,
  ): Promise<void> {
    try {
      const game = await this.gameService.makeMove(payload.gameId, payload.userId, payload.move);
      const room = `game:${payload.gameId}`;
      const state = GamePresenter.toDto(game);
      this.server.to(room).emit(WS_EVENTS.GAME.STATE, state);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to make move';
      client.emit(WS_EVENTS.GAME.ERROR, { message });
    }
  }

  @SubscribeMessage(WS_EVENTS.GAME.RESIGN)
  public async handleResign(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: ResignDto,
  ): Promise<void> {
    try {
      const game = await this.gameService.resign(payload.gameId, payload.userId);
      const room = `game:${payload.gameId}`;
      const state = GamePresenter.toDto(game);
      this.server.to(room).emit(WS_EVENTS.GAME.STATE, state);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to resign';
      client.emit(WS_EVENTS.GAME.ERROR, { message });
    }
  }
}

