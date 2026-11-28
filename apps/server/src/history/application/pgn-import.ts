import { randomUUID } from 'node:crypto';

import type { Color, MoveDto, Reason, Winner } from '@chess/shared';
import { Chess } from 'chess.js';

import type { HistoryRecord } from '@/history/domain';

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_GAMES = 100;
const REASONS: Reason[] = [
  'checkmate',
  'resignation',
  'timeout',
  'draw_agreement',
  'aborted',
  'abandonment',
  'administrative',
  'inactivity',
  'stalemate',
  'repetition',
  'fifty_moves',
  'insufficient_material',
];

export interface PgnImportIssue {
  game: number;
  move?: number;
  message: string;
}

export interface PgnImportResult {
  games: HistoryRecord[];
  errors: PgnImportIssue[];
}

export class PgnImportError extends Error {
  constructor(
    message: string,
    public readonly game: number,
    public readonly move?: number,
  ) {
    super(message);
    this.name = 'PgnImportError';
  }
}

function splitGames(text: string): string[] {
  const games: string[] = [];
  let current: string[] = [];

  for (const line of text.split(/\r?\n/)) {
    if (/^\[Event\s/.test(line) && current.some((item) => item.trim())) {
      games.push(current.join('\n'));
      current = [];
    }
    current.push(line);
  }
  if (current.some((item) => item.trim())) games.push(current.join('\n'));
  return games;
}

function parseTags(chunk: string): Record<string, string> {
  const tags: Record<string, string> = {};
  for (const match of chunk.matchAll(/^\[(\w+)\s+"([^"]*)"\]\s*$/gm)) {
    tags[match[1]] = match[2];
  }
  return tags;
}

function parseClock(comment: string | undefined): number | undefined {
  const match = comment?.match(/\[%clk\s+(\d+):(\d{2}):(\d{2})\]/);
  if (!match) return undefined;
  return (
    (Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3])) * 1000
  );
}

function parseWinner(result: string | undefined): Winner {
  if (result === '1-0') return 'w';
  if (result === '0-1') return 'b';
  if (result === '1/2-1/2') return 'draw';
  return null;
}

function parseDate(value: string | undefined): Date | undefined {
  const match = value?.match(/^(\d{4})\.(\d{2})\.(\d{2})$/);
  if (!match) return undefined;
  const date = new Date(`${match[1]}-${match[2]}-${match[3]}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function parseGame(chunk: string, number: number): HistoryRecord {
  const tags = parseTags(chunk);
  if (Object.keys(tags).length === 0) {
    throw new PgnImportError('No PGN tags found', number);
  }
  if (tags.Variant && tags.Variant !== 'Standard') {
    throw new PgnImportError(`Unsupported variant: ${tags.Variant}`, number);
  }

  let chess: Chess;
  try {
    chess = new Chess(tags.FEN ?? new Chess().fen());
  } catch {
    throw new PgnImportError('Invalid FEN tag', number);
  }
  const initialFen = chess.fen();

  const body = chunk
    .split(/\r?\n/)
    .filter((line) => !line.startsWith('['))
    .join(' ');
  const tokens = body.match(/\{[^}]*\}|\([^)]*\)|\$\d+|\d+\.+|\S+/g) ?? [];
  const moves: MoveDto[] = [];

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (
      token.startsWith('{') ||
      token.startsWith('(') ||
      token.startsWith('$') ||
      /^\d+\.+$/.test(token) ||
      /^(1-0|0-1|1\/2-1\/2|\*)$/.test(token)
    ) {
      continue;
    }

    const halfmove = moves.length + 1;
    let move;
    try {
      move = chess.move(token);
    } catch {
      throw new PgnImportError(`Invalid SAN "${token}"`, number, halfmove);
    }
    if (!move) {
      throw new PgnImportError(`Invalid SAN "${token}"`, number, halfmove);
    }

    const clock = parseClock(tokens[index + 1]);
    moves.push({
      halfmove,
      from: move.from,
      to: move.to,
      ...(move.promotion ? { promotion: move.promotion as MoveDto['promotion'] } : {}),
      san: move.san,
      uci: move.lan,
      fenAfter: chess.fen(),
      ...(move.color === 'w' ? { whiteTimeMs: clock } : { blackTimeMs: clock }),
    });
  }

  const [seconds = '', increment = ''] = (tags.TimeControl ?? '').split('+');
  const totalSeconds = Number(seconds);
  const incrementSeconds = Number(increment || 0);
  const timeControl =
    Number.isInteger(totalSeconds) && totalSeconds > 0 && Number.isInteger(incrementSeconds)
      ? {
          minutes: Math.max(1, Math.min(180, Math.round(totalSeconds / 60))),
          incrementSeconds: Math.max(0, Math.min(60, incrementSeconds)),
        }
      : undefined;

  const code = tags.TerminationCode as Reason | undefined;
  const reason: Reason | undefined = code && REASONS.includes(code)
    ? code
    : moves.at(-1)?.san.endsWith('#')
      ? 'checkmate'
      : undefined;
  const startedAt = parseDate(tags.Date);

  return {
    id: randomUUID(),
    whitePlayerId: tags.White || '?',
    blackPlayerId: tags.Black || undefined,
    fen: chess.fen(),
    status: 'finished',
    turn: chess.turn() as Color,
    moves,
    winner: parseWinner(tags.Result),
    reason,
    rated: false,
    timeControl,
    ...(startedAt ? { startedAt, finishedAt: startedAt } : {}),
    isImported: true,
    whiteName: tags.White || undefined,
    blackName: tags.Black || undefined,
    initialFen,
  };
}

export function parsePgn(text: string): PgnImportResult {
  if (Buffer.byteLength(text, 'utf8') > MAX_BYTES) {
    throw new PgnImportError('PGN exceeds 5 MB', 0);
  }
  const chunks = splitGames(text);
  if (chunks.length > MAX_GAMES) {
    throw new PgnImportError('PGN exceeds 100 games', 0);
  }

  const result: PgnImportResult = { games: [], errors: [] };
  chunks.forEach((chunk, index) => {
    try {
      result.games.push(parseGame(chunk, index + 1));
    } catch (error) {
      if (error instanceof PgnImportError) {
        result.errors.push({
          game: error.game,
          ...(error.move ? { move: error.move } : {}),
          message: error.message,
        });
        return;
      }
      throw error;
    }
  });
  return result;
}
