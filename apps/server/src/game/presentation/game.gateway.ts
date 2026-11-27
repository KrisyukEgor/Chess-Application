import { GameErrorDto, WS_EVENTS } from '@chess/shared';
import {
  HttpException,
  HttpStatus,
  Logger,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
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

import { CurrentUser, UseWsAuth } from '@/auth';
import { GameService, PresenceService } from '@/game/application';
import { Game } from '@/game/domain';
import { GameIdDto, MakeMoveDto } from '@/game/presentation/dto';
import { GamePresenter } from '@/game/presentation/game.presenter';

@UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
@UseWsAuth()
@WebSocketGateway({
  namespace: '/game',
})
export class GameGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(GameGateway.name);

  @WebSocketServer()
  private readonly server: Server;

  constructor(
    private readonly gameService: GameService,
    private readonly presence: PresenceService,
  ) {}

  public handleConnection(client: Socket): void {
    this.logger.debug(`Client connected: ${client.id}`);
  }

  public async handleDisconnect(client: Socket): Promise<void> {
    const data = (client.data ?? {}) as { gameId?: string; userId?: string };
    if (data.gameId && data.userId) {
      await this.presence.disconnected(data.gameId, data.userId, client.id);
    }
    this.logger.debug(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage(WS_EVENTS.GAME.JOIN)
  public async handleJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: GameIdDto,
    @CurrentUser('sub') userId: string,
  ): Promise<void> {
    try {
      const game = await this.gameService.getGame(payload.gameId);
      await client.join(`game:${game.id}`);
      const data = (client.data ?? {}) as { gameId?: string; userId?: string };
      data.gameId = game.id;
      data.userId = userId;
      client.data = data;
      await this.presence.connected(game.id, userId, client.id);
      client.emit(WS_EVENTS.GAME.STATE, this.toState(game));
    } catch (error) {
      this.emitError(client, error);
    }
  }

  @SubscribeMessage(WS_EVENTS.GAME.MOVE)
  public handleMove(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: MakeMoveDto,
    @CurrentUser('sub') userId: string,
  ): Promise<void> {
    return this.runAction(client, () =>
      this.gameService.makeMove(payload.gameId, userId, payload.move, {
        messageId: payload.messageId,
        halfmove: payload.halfmove,
        fenBefore: payload.fenBefore,
      }),
    );
  }

  @SubscribeMessage(WS_EVENTS.GAME.RESIGN)
  public handleResign(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: GameIdDto,
    @CurrentUser('sub') userId: string,
  ): Promise<void> {
    return this.runAction(client, () => this.gameService.resign(payload.gameId, userId));
  }

  @SubscribeMessage(WS_EVENTS.GAME.ABORT)
  public handleAbort(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: GameIdDto,
    @CurrentUser('sub') userId: string,
  ): Promise<void> {
    return this.runAction(client, () => this.gameService.abort(payload.gameId, userId));
  }

  @SubscribeMessage(WS_EVENTS.GAME.DRAW_OFFER)
  public handleDrawOffer(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: GameIdDto,
    @CurrentUser('sub') userId: string,
  ): Promise<void> {
    return this.runAction(client, () => this.gameService.offerDraw(payload.gameId, userId));
  }

  @SubscribeMessage(WS_EVENTS.GAME.DRAW_ACCEPT)
  public handleDrawAccept(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: GameIdDto,
    @CurrentUser('sub') userId: string,
  ): Promise<void> {
    return this.runAction(client, () => this.gameService.acceptDraw(payload.gameId, userId));
  }

  @SubscribeMessage(WS_EVENTS.GAME.DRAW_DECLINE)
  public handleDrawDecline(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: GameIdDto,
    @CurrentUser('sub') userId: string,
  ): Promise<void> {
    return this.runAction(client, () => this.gameService.declineDraw(payload.gameId, userId));
  }

  @SubscribeMessage(WS_EVENTS.GAME.TAKEBACK_REQUEST)
  public handleTakebackRequest(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: GameIdDto,
    @CurrentUser('sub') userId: string,
  ): Promise<void> {
    return this.runAction(client, () =>
      this.gameService.requestTakeback(payload.gameId, userId),
    );
  }

  @SubscribeMessage(WS_EVENTS.GAME.TAKEBACK_ACCEPT)
  public handleTakebackAccept(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: GameIdDto,
    @CurrentUser('sub') userId: string,
  ): Promise<void> {
    return this.runAction(client, () =>
      this.gameService.acceptTakeback(payload.gameId, userId),
    );
  }

  @SubscribeMessage(WS_EVENTS.GAME.TAKEBACK_DECLINE)
  public handleTakebackDecline(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: GameIdDto,
    @CurrentUser('sub') userId: string,
  ): Promise<void> {
    return this.runAction(client, () =>
      this.gameService.declineTakeback(payload.gameId, userId),
    );
  }

  @SubscribeMessage(WS_EVENTS.GAME.ABANDON)
  public handleAbandon(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: GameIdDto,
    @CurrentUser('sub') userId: string,
  ): Promise<void> {
    return this.runAction(client, () =>
      this.gameService.claimAbandonment(payload.gameId, userId),
    );
  }

  private async runAction(client: Socket, action: () => Promise<Game>): Promise<void> {
    try {
      const data = (client.data ?? {}) as { gameId?: string; user?: { sub?: string } };
      if (data.gameId && data.user?.sub) {
        await this.presence.touch(data.gameId, data.user.sub);
      }
      const game = await action();
      this.server.to(`game:${game.id}`).emit(WS_EVENTS.GAME.STATE, this.toState(game));
    } catch (error) {
      this.emitError(client, error);
    }
  }

  private toState(game: Game) {
    return GamePresenter.toDto(this.gameService.snapshot(game));
  }

  private emitError(client: Socket, error: unknown): void {
    if (error instanceof HttpException) {
      const response = error.getResponse();
      const rawMessage =
        typeof response === 'string'
          ? response
          : ((response as { message?: string | string[] }).message ?? error.message);

      const payload: GameErrorDto = {
        code: HttpStatus[error.getStatus()],
        message: Array.isArray(rawMessage) ? rawMessage.join(', ') : rawMessage,
      };
      client.emit(WS_EVENTS.GAME.ERROR, payload);
      return;
    }

    this.logger.error(error instanceof Error ? error.stack : String(error));
    const payload: GameErrorDto = {
      code: 'GAME_ERROR',
      message: error instanceof Error ? error.message : 'Game action failed',
    };
    client.emit(WS_EVENTS.GAME.ERROR, payload);
  }
}
