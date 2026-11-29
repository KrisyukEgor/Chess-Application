import type { GameCategory, TimeControlDto } from '@chess/shared';

export function classifyCategory(timeControl?: TimeControlDto): GameCategory | undefined {
  if (!timeControl) return undefined;

  const seconds = timeControl.minutes * 60 + timeControl.incrementSeconds * 40;
  if (seconds < 180) return 'bullet';
  if (seconds < 600) return 'blitz';
  return 'rapid';
}
