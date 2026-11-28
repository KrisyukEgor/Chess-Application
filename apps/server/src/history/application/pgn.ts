import { Chess } from 'chess.js';

import type { HistoryRecord } from '@/history/domain';

export interface PgnNames {
  white: string;
  black: string;
}

const TERMINATION: Record<string, string> = {
  checkmate: 'Checkmate',
  resignation: 'Resignation',
  timeout: 'Time forfeiture',
  draw_agreement: 'Draw by agreement',
  aborted: 'Aborted',
  abandonment: 'Abandoned game',
  administrative: 'Administrative',
  inactivity: 'Inactivity',
  stalemate: 'Stalemate',
  repetition: 'Threefold repetition',
  fifty_moves: 'Fifty-move rule',
  insufficient_material: 'Insufficient material',
};

function escapeTag(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function formatClock(ms: number | undefined): string {
  const total = Math.max(0, Math.ceil((ms ?? 0) / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${hours}:${pad(minutes)}:${pad(seconds)}`;
}

function resultTag(record: HistoryRecord): string {
  if (record.winner === 'w') return '1-0';
  if (record.winner === 'b') return '0-1';
  if (record.winner === 'draw') return '1/2-1/2';
  return '*';
}

function wrapMovetext(tokens: string[]): string[] {
  const lines: string[] = [];
  let line = '';
  for (const token of tokens) {
    if (line.length + token.length + 1 > 80 && line) {
      lines.push(line.trimEnd());
      line = '';
    }
    line += `${token} `;
  }
  if (line.trim()) lines.push(line.trimEnd());
  return lines;
}

export function toPgn(record: HistoryRecord, names: PgnNames, initialFen?: string): string {
  const date = (record.startedAt ?? record.finishedAt ?? new Date())
    .toISOString()
    .slice(0, 10)
    .replace(/-/g, '.');
  const tags = [
    '[Event "Chess Application"]',
    '[Site "Chess Application"]',
    `[Date "${date}"]`,
    '[Round "1"]',
    `[White "${escapeTag(names.white)}"]`,
    `[Black "${escapeTag(names.black)}"]`,
    `[Result "${resultTag(record)}"]`,
  ];

  if (record.timeControl) {
    tags.push(
      `[TimeControl "${record.timeControl.minutes * 60}+${record.timeControl.incrementSeconds}"]`,
    );
  }
  if (record.reason) {
    tags.push(
      `[Termination "${escapeTag(TERMINATION[record.reason] ?? record.reason)}"]`,
      `[TerminationCode "${record.reason}"]`,
    );
  }

  // shortcut: для партий без сохранённой стартовой FEN восстанавливаем её
  // проигрыванием ходов от стандартной позиции; если нельзя — не выдумываем.
  let startFen = initialFen;
  if (!startFen) {
    const replay = new Chess();
    startFen = replay.fen();
    for (const move of record.moves) {
      try {
        replay.move({ from: move.from, to: move.to, promotion: move.promotion });
      } catch {
        startFen = undefined;
        break;
      }
    }
    if (startFen && replay.fen() !== record.fen) startFen = undefined;
  }
  if (startFen && startFen !== new Chess().fen()) {
    tags.push('[SetUp "1"]', `[FEN "${startFen}"]`);
  }

  const tokens: string[] = [];
  record.moves.forEach((move, index) => {
    if (index % 2 === 0) tokens.push(`${Math.floor(index / 2) + 1}.`);
    tokens.push(move.san);
    const clock = index % 2 === 0 ? move.whiteTimeMs : move.blackTimeMs;
    if (clock !== undefined) tokens.push(`{[%clk ${formatClock(clock)}]}`);
  });

  return [...tags, '', ...wrapMovetext(tokens), ''].join('\n');
}
