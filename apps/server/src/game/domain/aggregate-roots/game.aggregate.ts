import { Color, GameStatus, Reason, Winner } from '@chess/shared';

import { Player } from '@/game/domain/entities';
import { GameFinishedEvent,MoveMadeEvent } from '@/game/domain/events/game.events';
import { FenString, GameId,Move } from '@/game/domain/value-objects';
import { AggregateRoot } from '@/shared/domain';

export interface GameProps {
  whitePlayer: Player;
  blackPlayer?: Player;
  fen: FenString;
  status: GameStatus;
  turn: Color;
  moves: Move[];
  winner?: Winner;
  startedAt?: Date;
  finishedAt?: Date;
}

export class Game extends AggregateRoot<GameProps, string> {
  private constructor(id: GameId, props: GameProps) {
    super(id.value, props);
  }

  public static create(id: GameId, whitePlayer: Player, blackPlayer?: Player): Game {
    const fen = FenString.initial();
    const game = new Game(id, {
      whitePlayer,
      blackPlayer,
      fen,
      status: blackPlayer ? 'in_progress' : 'waiting',
      turn: 'w',
      moves: [],
      winner: null,
      startedAt: blackPlayer ? new Date() : undefined,
    });
    return game;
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

  get winner(): Color | 'draw' | null | undefined {
    return this.props.winner;
  }

  public joinBlack(player: Player): void {
    if (this.props.blackPlayer) {
      throw new Error('Black player is already assigned');
    }
    if (this.props.whitePlayer.userId === player.userId) {
      throw new Error('Player cannot play against themselves');
    }
    this.props.blackPlayer = player;
    this.props.status = 'in_progress';
    this.props.startedAt = new Date();
  }

  public applyMove(
    move: Move,
    nextFen: FenString,
    isCheckmate = false,
    isDraw = false,
    drawReason: Reason = 'stalemate',
  ): void {
    if (this.props.status !== 'in_progress') {
      throw new Error(`Cannot make a move in a game that is ${this.props.status}`);
    }

    const previousTurn = this.props.turn;
    this.props.moves.push(move);
    this.props.fen = nextFen;
    this.props.turn = nextFen.activeColor;

    this.addDomainEvent(new MoveMadeEvent(this.id, move, nextFen.value, this.props.turn));

    if (isCheckmate) {
      this.finish(previousTurn, 'checkmate');
    } else if (isDraw) {
      this.finish('draw', drawReason);
    }
  }

  public resign(playerColor: Color): void {
    if (this.props.status !== 'in_progress') {
      throw new Error('Cannot resign an inactive game');
    }
    const winner: Color = playerColor === 'w' ? 'b' : 'w';
    this.finish(winner, 'resignation');
  }

  private finish(winner: Winner, reason: Reason): void {
    this.props.status = 'finished';
    this.props.winner = winner;
    this.props.finishedAt = new Date();
    this.addDomainEvent(new GameFinishedEvent(this.id, winner, reason));
  }
}
