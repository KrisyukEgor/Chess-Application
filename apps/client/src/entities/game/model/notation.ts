import type { MoveDto } from '@chess/shared';

export type Notation = 'san' | 'uci';

const RU_PIECES: Record<string, string> = { K: 'Кр', Q: 'Ф', R: 'Л', B: 'С', N: 'К' };

export function localizeSan(san: string, russian: boolean): string {
  if (!russian) return san;
  return san.replace(/[KQRBN]/g, (letter) => RU_PIECES[letter] ?? letter);
}

export function formatMove(
  move: Pick<MoveDto, 'san' | 'uci'>,
  notation: Notation,
  russian = false,
): string {
  return notation === 'uci' ? move.uci : localizeSan(move.san, russian);
}
