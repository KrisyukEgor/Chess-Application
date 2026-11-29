import { GameErrorDto, WS_EVENTS } from '@chess/shared';
import {
  HttpException,
  HttpStatus,
  Inject,
  Logger,
  OnModuleInit,
  Optional,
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
  WsException,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

import { CurrentUser, UseWsAuth } from '@/auth';
import {
  GAME_ACCESS_CLIENT,
  GameService,
  IGameAccessClient,
} from '@/game/application';
import { Game, GameFinishedEvent } from '@/game/domain';
import { GameIdDto, MakeMoveDto, PingDto } from '@/game/presentation/dto';
import { GamePresenter } from '@/game/presentation/game.presenter';
import { EVENT_BUS, IEventBus } from '@/shared/application';

@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
@UseWsAuth()
@WebSocketGateway({
  namespace: '/game',
})
export class GameGateway implements OnGatewayConnection, OnGatewayDisconnect, OnModuleInit {
  private readonly logger = new Logger(GameGateway.name);

  @WebSocketServer()
  private readonly server: Server;

  constructor(
    private readonly gameService: GameService,
    @Inject(EVENT_BUS) private readonly eventBus: IEventBus,
    @Optional() @Inject(GAME_ACCESS_CLIENT) private readonly access?: IGameAccessClient,
  ) {}

  public onModuleInit(): void {
    this.eventBus.subscribe<GameFinishedEvent>(GameFinishedEvent.name, (event) => {
      void this.broadcastState(event.aggregateId);
    });
  }

  public handleConnection(client: Socket): void {
    this.logger.debug(`Client connected: ${client.id}`);
  }

  public handleDisconnect(client: Socket): void {
    this.logger.debug(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage(WS_EVENTS.GAME.JOIN)
  public async handleJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: GameIdDto,
    @CurrentUser('sub') userId: string,
  ): Promise<void> {
    try {
      if (this.access && !(await this.access.canAccess(payload.gameId, userId))) {
        throw new WsException('Not allowed to observe this game');
      }
      const game = await this.gameService.getGame(payload.gameId);
      if (payload.lastPly !== undefined && payload.lastPly !== game.moves.length) {
        this.logger.debug(
          `Client ${client.id} joined game ${game.id} at ply ${payload.lastPly}, server has ${game.moves.length}`,
        );
      }
      await client.join(`game:${game.id}`);
      const data = (client.data ?? {}) as { gameId?: string; userId?: string };
      data.gameId = game.id;
      data.userId = userId;
      client.data = data;
      client.emit(WS_EVENTS.GAME.STATE, this.toState(game));
    } catch (error) {
      this.emitError(client, error);
    }
  }

  @SubscribeMessage(WS_EVENTS.GAME.PING)
  public handlePing(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: PingDto,
  ): void {
    client.emit(WS_EVENTS.GAME.PONG, { at: payload.at });
  }

  @SubscribeMessage(WS_EVENTS.GAME.MOVE)
  public handleMove(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: MakeMoveDto,
    @CurrentUser('sub') userId: string,
  ): Promise<void> {
    return this.runAction(client, payload, () =>
      this.gameService.makeMove(payload.gameId, userId, payload.move, {
        messageId: payload.messageId,
        halfmove: payload.halfmove,
        fenBefore: payload.fenBefore,
        rttMs: payload.rttMs,
      }),
    );
  }

  @SubscribeMessage(WS_EVENTS.GAME.RESIGN)
  public handleResign(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: GameIdDto,
    @CurrentUser('sub') userId: string,
  ): Promise<void> {
    return this.runAction(client, payload, () => this.gameService.resign(payload.gameId, userId));
  }

  @SubscribeMessage(WS_EVENTS.GAME.ABORT)
  public handleAbort(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: GameIdDto,
    @CurrentUser('sub') userId: string,
  ): Promise<void> {
    return this.runAction(client, payload, () => this.gameService.abort(payload.gameId, userId));
  }

  @SubscribeMessage(WS_EVENTS.GAME.DRAW_OFFER)
  public handleDrawOffer(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: GameIdDto,
    @CurrentUser('sub') userId: string,
  ): Promise<void> {
    return this.runAction(client, payload, () => this.gameService.offerDraw(payload.gameId, userId));
  }

  @SubscribeMessage(WS_EVENTS.GAME.DRAW_ACCEPT)
  public handleDrawAccept(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: GameIdDto,
    @CurrentUser('sub') userId: string,
  ): Promise<void> {
    return this.runAction(client, payload, () => this.gameService.acceptDraw(payload.gameId, userId));
  }

  @SubscribeMessage(WS_EVENTS.GAME.DRAW_DECLINE)
  public handleDrawDecline(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: GameIdDto,
    @CurrentUser('sub') userId: string,
  ): Promise<void> {
    return this.runAction(client, payload, () => this.gameService.declineDraw(payload.gameId, userId));
  }

  @SubscribeMessage(WS_EVENTS.GAME.TAKEBACK_REQUEST)
  public handleTakebackRequest(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: GameIdDto,
    @CurrentUser('sub') userId: string,
  ): Promise<void> {
    return this.runAction(client, payload, () =>
      this.gameService.requestTakeback(payload.gameId, userId),
    );
  }

  @SubscribeMessage(WS_EVENTS.GAME.TAKEBACK_ACCEPT)
  public handleTakebackAccept(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: GameIdDto,
    @CurrentUser('sub') userId: string,
  ): Promise<void> {
    return this.runAction(client, payload, () =>
      this.gameService.acceptTakeback(payload.gameId, userId),
    );
  }

  @SubscribeMessage(WS_EVENTS.GAME.TAKEBACK_DECLINE)
  public handleTakebackDecline(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: GameIdDto,
    @CurrentUser('sub') userId: string,
  ): Promise<void> {
    return this.runAction(client, payload, () =>
      this.gameService.declineTakeback(payload.gameId, userId),
    );
  }

  private async runAction(
    client: Socket,
    payload: GameIdDto,
    action: () => Promise<Game>,
  ): Promise<void> {
    try {
      const game = await action();
      this.server.to(`game:${game.id}`).emit(WS_EVENTS.GAME.STATE, this.toState(game));
    } catch (error) {
      this.emitError(client, error);
      await this.resync(client, payload.gameId);
    }
  }

  private async broadcastState(gameId: string): Promise<void> {
    try {
      const game = await this.gameService.getGame(gameId);
      this.server.to(`game:${game.id}`).emit(WS_EVENTS.GAME.STATE, this.toState(game));
    } catch (error) {
      this.logger.error(
        `Failed to broadcast game ${gameId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private async resync(client: Socket, gameId: string): Promise<void> {
    // Best-effort: ошибка уже отправлена инициатору, состояние догоняется отдельно.
    try {
      const game = await this.gameService.getGame(gameId);
      client.emit(WS_EVENTS.GAME.STATE, this.toState(game));
    } catch {
      this.logger.debug(`Failed to resync client ${client.id} for game ${gameId}`);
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
