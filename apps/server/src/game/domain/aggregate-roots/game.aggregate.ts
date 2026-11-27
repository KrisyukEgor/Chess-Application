import { Color, DrawReason, GameStatus, Reason, Winner } from '@chess/shared';

import { AUTO_ABORT_MS, MAX_RTT_COMPENSATION_MS } from '@/game/domain/constants';
import { Player } from '@/game/domain/entities';
import { GameFinishedEvent, MoveMadeEvent } from '@/game/domain/events';
import { FenString, GameId, Move, TimeControl } from '@/game/domain/value-objects';
import { AggregateRoot } from '@/shared/domain';

export type MoveOutcome =
  { kind: 'none' } | { kind: 'checkmate' } | { kind: 'draw'; reason: DrawReason };

export interface DrawOffer {
  by: Color;
  playerMoves: number;
}

export interface TakebackRequest {
  by: Color;
  plies: number;
}

export interface GameProps {
  whitePlayer: Player;
  blackPlayer?: Player;
  fen: FenString;
  status: GameStatus;
  turn: Color;
  moves: Move[];
  winner?: Winner;
  reason?: Reason;
  timeControl?: TimeControl;
  rated?: boolean;
  lastMoveAt?: Date;
  drawOffer?: DrawOffer;
  lastDrawOffer?: DrawOffer;
  takebackRequest?: TakebackRequest;
  processedMessageIds?: string[];
  startedAt?: Date;
  finishedAt?: Date;
}

export interface GameCreationOptions {
  timeControl?: TimeControl;
  rated?: boolean;
}

export class Game extends AggregateRoot<GameProps, string> {
  private constructor(id: GameId, props: GameProps) {
    super(id.value, props);
  }

  public static create(
    id: GameId,
    whitePlayer: Player,
    blackPlayer?: Player,
    options: GameCreationOptions = {},
  ): Game {
    const now = new Date();
    const isStarted = Boolean(blackPlayer);

    if (whitePlayer.color !== 'w') {
      throw new Error('White player must have white color');
    }
    if (blackPlayer && blackPlayer.color !== 'b') {
      throw new Error('Black player must have black color');
    }
    if (blackPlayer && blackPlayer.userId === whitePlayer.userId) {
      throw new Error('Player cannot play against themselves');
    }

    if (options.timeControl) {
      whitePlayer.setTimeRemaining(options.timeControl.initialMs);
      blackPlayer?.setTimeRemaining(options.timeControl.initialMs);
    }

    return new Game(id, {
      whitePlayer,
      blackPlayer,
      fen: FenString.initial(),
      status: isStarted ? 'in_progress' : 'waiting',
      turn: 'w',
      moves: [],
      winner: null,
      timeControl: options.timeControl,
      rated: options.rated ?? false,
      lastMoveAt: isStarted ? now : undefined,
      startedAt: isStarted ? now : undefined,
    });
  }

  public static restore(id: GameId, props: GameProps): Game {
    return new Game(id, props);
  }

  get whitePlayer(): Player {
    return this.props.whitePlayer;
  }

  get blackPlayer(): Player | undefined {
    return this.props.blackPlayer;
  }

  get fen(): FenString {
    return this.props.fen;
  }

  get status(): GameStatus {
    return this.props.status;
  }

  get turn(): Color {
    return this.props.turn;
  }

  get moves(): readonly Move[] {
    return [...this.props.moves];
  }

  get winner(): Winner | undefined {
    return this.props.winner;
  }

  get reason(): Reason | undefined {
    return this.props.reason;
  }

  get timeControl(): TimeControl | undefined {
    return this.props.timeControl;
  }

  get rated(): boolean {
    return this.props.rated ?? false;
  }

  get startedAt(): Date | undefined {
    return this.props.startedAt;
  }

  get finishedAt(): Date | undefined {
    return this.props.finishedAt;
  }

  get lastMoveAt(): Date | undefined {
    return this.props.lastMoveAt;
  }

  get drawOffer(): DrawOffer | undefined {
    return this.props.drawOffer ? { ...this.props.drawOffer } : undefined;
  }

  get takebackRequest(): TakebackRequest | undefined {
    return this.props.takebackRequest ? { ...this.props.takebackRequest } : undefined;
  }

  get lastDrawOffer(): DrawOffer | undefined {
    return this.props.lastDrawOffer ? { ...this.props.lastDrawOffer } : undefined;
  }

  get processedMessageIds(): string[] {
    return [...(this.props.processedMessageIds ?? [])];
  }

  public hasProcessedMessage(messageId: string): boolean {
    return this.props.processedMessageIds?.includes(messageId) ?? false;
  }

  public markMessageProcessed(messageId: string): void {
    if (this.hasProcessedMessage(messageId)) {
      return;
    }
    (this.props.processedMessageIds ??= []).push(messageId);
  }

  public joinBlack(player: Player): void {
    if (player.color !== 'b') {
      throw new Error('Black player must have black color');
    }
    if (this.props.blackPlayer) {
      throw new Error('Black player is already assigned');
    }
    if (this.props.whitePlayer.userId === player.userId) {
      throw new Error('Player cannot play against themselves');
    }

    if (this.props.timeControl) {
      player.setTimeRemaining(this.props.timeControl.initialMs);
    }

    const now = new Date();
    this.props.blackPlayer = player;
    this.props.status = 'in_progress';
    this.props.startedAt = now;
    this.props.lastMoveAt = now;
  }

  public applyMove(
    move: Move,
    nextFen: FenString,
    outcome: MoveOutcome = { kind: 'none' },
    timing: { now?: Date; rttMs?: number } = {},
  ): void {
    this.ensureInProgress();

    if (move.halfmove !== this.props.moves.length + 1) {
      throw new Error(
        `Unexpected halfmove number: expected ${this.props.moves.length + 1}, got ${move.halfmove}`,
      );
    }
    if (move.fenAfter !== nextFen.value) {
      throw new Error('Move FEN does not match the resulting position');
    }

    const now = timing.now ?? new Date();
    const mover = this.playerByColor(this.props.turn);

    if (this.props.timeControl) {
      const base = mover.timeRemainingMs ?? this.props.timeControl.initialMs;
      if (mover.hasMoved && this.props.lastMoveAt) {
        const elapsed = Math.max(
          0,
          now.getTime() - this.props.lastMoveAt.getTime() - this.rttCompensation(timing.rttMs),
        );
        mover.setTimeRemaining(Math.max(0, base - elapsed));
      } else {
        mover.setTimeRemaining(base);
      }
      mover.addTime(this.props.timeControl.incrementMs);
    }

    mover.markMoved();

    const recordedMove = move.withClocks(
      this.props.whitePlayer.timeRemainingMs,
      this.props.blackPlayer?.timeRemainingMs,
    );

    this.props.moves.push(recordedMove);
    this.props.fen = nextFen;
    this.props.turn = nextFen.activeColor;
    this.props.lastMoveAt = now;
    this.props.drawOffer = undefined;

    this.addDomainEvent(new MoveMadeEvent(this.id, recordedMove, nextFen.value, this.props.turn));

    if (outcome.kind === 'checkmate') {
      this.finish(mover.color, 'checkmate');
    } else if (outcome.kind === 'draw') {
      this.finish('draw', outcome.reason);
    }
  }

  public resign(playerColor: Color): void {
    this.ensureInProgress();
    this.playerByColor(playerColor);
    this.finish(playerColor === 'w' ? 'b' : 'w', 'resignation');
  }

  public finishOnTime(loserColor: Color, insufficientMaterial: boolean): void {
    this.ensureInProgress();
    this.playerByColor(loserColor);

    if (this.props.timeControl) {
      this.playerByColor(loserColor).setTimeRemaining(0);
    }

    if (insufficientMaterial) {
      this.finish('draw', 'timeout');
      return;
    }
    this.finish(loserColor === 'w' ? 'b' : 'w', 'timeout');
  }

  public claimAbandonment(claimant: Color): void {
    this.ensureInProgress();
    this.playerByColor(claimant);
    this.finish(claimant, 'abandonment');
  }

  public abort(): void {
    this.ensureInProgress();
    if (this.props.moves.length >= 2) {
      throw new Error('Cannot abort a game after two halfmoves');
    }
    this.finish(null, 'aborted');
  }

  public autoAbort(now: Date = new Date()): boolean {
    if (this.props.status !== 'in_progress' || this.props.moves.length >= 2) {
      return false;
    }
    const since = this.props.moves.length === 0 ? this.props.startedAt : this.props.lastMoveAt;
    if (!since || now.getTime() - since.getTime() < AUTO_ABORT_MS) {
      return false;
    }
    this.abort();
    return true;
  }

  public offerDraw(color: Color): void {
    this.ensureInProgress();
    this.playerByColor(color);

    if (this.props.drawOffer) {
      throw new Error('A draw offer is already pending');
    }

    const last = this.props.lastDrawOffer;
    if (last?.by === color && last.playerMoves === this.movesPlayedBy(color)) {
      throw new Error('A draw can be offered again only after your own move');
    }

    const offer: DrawOffer = {
      by: color,
      playerMoves: this.movesPlayedBy(color),
    };
    this.props.drawOffer = offer;
    this.props.lastDrawOffer = offer;
  }

  public acceptDraw(color: Color): void {
    this.ensureInProgress();
    const offer = this.props.drawOffer;
    if (!offer || offer.by === color) {
      throw new Error('There is no draw offer from the opponent');
    }
    this.props.drawOffer = undefined;
    this.finish('draw', 'draw_agreement');
  }

  public declineDraw(color: Color): void {
    this.ensureInProgress();
    const offer = this.props.drawOffer;
    if (!offer || offer.by === color) {
      throw new Error('There is no draw offer from the opponent');
    }
    this.props.drawOffer = undefined;
  }

  public requestTakeback(color: Color): void {
    this.ensureInProgress();
    this.playerByColor(color);

    if (this.props.rated) {
      throw new Error('Takeback is not allowed in a rated game');
    }
    if (this.props.moves.length === 0) {
      throw new Error('There are no moves to take back');
    }
    if (this.props.takebackRequest) {
      throw new Error('A takeback request is already pending');
    }

    const lastMover = this.props.turn === 'w' ? 'b' : 'w';
    const plies = lastMover === color ? 1 : 2;
    if (this.props.moves.length < plies) {
      throw new Error('Not enough moves to take back');
    }

    this.props.takebackRequest = { by: color, plies };
  }

  public acceptTakeback(color: Color, now: Date = new Date()): void {
    this.ensureInProgress();
    const request = this.props.takebackRequest;
    if (!request || request.by === color) {
      throw new Error('There is no takeback request from the opponent');
    }

    this.undo(request.plies, now);
    this.props.takebackRequest = undefined;
    this.props.drawOffer = undefined;
  }

  public declineTakeback(color: Color): void {
    this.ensureInProgress();
    const request = this.props.takebackRequest;
    if (!request || request.by === color) {
      throw new Error('There is no takeback request from the opponent');
    }
    this.props.takebackRequest = undefined;
  }

  public remainingMs(color: Color, now: Date = new Date()): number | undefined {
    if (!this.props.timeControl) {
      return undefined;
    }

    const player = this.playerByColor(color);
    const base = player.timeRemainingMs ?? this.props.timeControl.initialMs;
    if (
      this.props.status !== 'in_progress' ||
      color !== this.props.turn ||
      !player.hasMoved ||
      !this.props.lastMoveAt
    ) {
      return base;
    }

    const elapsed = Math.max(0, now.getTime() - this.props.lastMoveAt.getTime());
    return Math.max(0, base - elapsed);
  }

  private undo(plies: number, now: Date): void {
    const remaining = this.props.moves.slice(0, this.props.moves.length - plies);
    const last = remaining[remaining.length - 1];

    this.props.moves = remaining;
    this.props.fen = last ? FenString.create(last.fenAfter) : FenString.initial();
    this.props.turn = this.props.fen.activeColor;
    this.props.lastMoveAt = now;

    this.props.whitePlayer.setTimeRemaining(last?.whiteTimeMs ?? this.props.timeControl?.initialMs);
    this.props.blackPlayer?.setTimeRemaining(
      last?.blackTimeMs ?? this.props.timeControl?.initialMs,
    );
    this.props.whitePlayer.setHasMoved(remaining.length >= 1);
    this.props.blackPlayer?.setHasMoved(remaining.length >= 2);
  }

  private playerByColor(color: Color): Player {
    const player = color === 'w' ? this.props.whitePlayer : this.props.blackPlayer;
    if (!player) {
      throw new Error(`There is no ${color === 'w' ? 'white' : 'black'} player in this game`);
    }
    return player;
  }

  private movesPlayedBy(color: Color): number {
    // shortcut: standard start assumed, custom-FEN games arrive with the bot (stage 6)
    return color === 'w'
      ? Math.ceil(this.props.moves.length / 2)
      : Math.floor(this.props.moves.length / 2);
  }

  private rttCompensation(rttMs = 0): number {
    return Math.min(Math.max(rttMs, 0) / 2, MAX_RTT_COMPENSATION_MS);
  }

  private ensureInProgress(): void {
    if (this.props.status !== 'in_progress') {
      throw new Error(`Game is not in progress (status: ${this.props.status})`);
    }
  }

  private finish(winner: Winner, reason: Reason): void {
    this.props.status = 'finished';
    this.props.winner = winner;
    this.props.reason = reason;
    this.props.finishedAt = new Date();
    this.addDomainEvent(new GameFinishedEvent(this.id, winner, reason));
  }
}
