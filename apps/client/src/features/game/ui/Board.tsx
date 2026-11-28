import type { Color, Square } from '@chess/shared';

import { parseBoard, PIECE_GLYPH, squareName } from '@/features/game/model/board';
import { ru } from '@/shared/i18n';

interface BoardProps {
  fen: string;
  myColor: Color | null;
  flipped: boolean;
  selected: Square | null;
  targets: Square[];
  illegalSquare: Square | null;
  lastMove?: { from: Square; to: Square };
  checkSquare: Square | null;
  onSquareClick: (square: Square) => void;
  onDrop: (from: Square, to: Square) => void;
}

export function Board({
  fen,
  myColor,
  flipped,
  selected,
  targets,
  illegalSquare,
  lastMove,
  checkSquare,
  onSquareClick,
  onDrop,
}: BoardProps) {
  const pieces = parseBoard(fen);

  return (
    <div className="match-board" aria-label={ru.game.boardLabel}>
      {pieces.map((piece, index) => {
        const square = squareName(index, flipped);
        const light = (Math.floor(index / 8) + (index % 8)) % 2 === 0;
        const className = [
          'square',
          light ? 'square--light' : 'square--dark',
          selected === square ? 'square--selected' : '',
          targets.includes(square) ? 'square--target' : '',
          illegalSquare === square ? 'square--illegal' : '',
          lastMove?.from === square || lastMove?.to === square ? 'square--last' : '',
          checkSquare === square ? 'square--check' : '',
        ]
          .filter(Boolean)
          .join(' ');

        return (
          <button
            key={square}
            type="button"
            className={className}
            aria-label={square}
            onClick={() => onSquareClick(square)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              const from = event.dataTransfer.getData('text/plain') as Square;
              if (from) onDrop(from, square);
            }}
          >
            {piece && (
              <span
                className={`piece piece--${piece.color}`}
                draggable={piece.color === myColor}
                onDragStart={(event) => event.dataTransfer.setData('text/plain', square)}
              >
                {PIECE_GLYPH[piece.color][piece.type]}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
