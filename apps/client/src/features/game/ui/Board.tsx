import type { Color, Square } from '@chess/shared';

import { parseBoard, squareAriaLabel, squareName } from '@/entities/game';
import { getLocale, ru } from '@/shared/i18n';
import { Piece } from '@/shared/ui';

interface BoardProps {
  fen: string;
  myColor: Color | null;
  flipped: boolean;
  selected: Square | null;
  targets: Square[];
  illegalSquare: Square | null;
  lastMove?: { from: Square; to: Square };
  checkSquare: Square | null;
  premoveFrom: Square | null;
  premoveTo: Square | null;
  interactive: boolean;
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
  premoveFrom,
  premoveTo,
  interactive,
  onSquareClick,
  onDrop,
}: BoardProps) {
  const pieces = parseBoard(fen);
  const order = pieces.map((_, index) => index);
  if (flipped) order.reverse();
  const locale = getLocale();

  return (
    <div className="match-board" role="group" aria-label={ru.game.boardLabel}>
      {order.map((index) => {
        const piece = pieces[index];
        // Ордера меняется при перевороте, координаты клетки — нет.
        const square = squareName(index);
        const light = (Math.floor(index / 8) + index % 8) % 2 === 0;
        const rank = Math.floor(index / 8);
        const file = index % 8;
        const showRank = flipped ? file === 7 : file === 0;
        const showFile = flipped ? rank === 0 : rank === 7;
        const visual = {
          selected: selected === square,
          target: targets.includes(square),
          illegal: illegalSquare === square,
          last: lastMove?.from === square || lastMove?.to === square,
          check: checkSquare === square,
          premove: premoveFrom === square || premoveTo === square,
        };
        const className = [
          'square',
          light ? 'square--light' : 'square--dark',
          visual.selected ? 'square--selected' : '',
          visual.target ? 'square--target' : '',
          visual.target && piece ? 'square--capture' : '',
          visual.illegal ? 'square--illegal' : '',
          visual.last ? 'square--last' : '',
          visual.check ? 'square--check' : '',
          visual.premove ? 'square--premove' : '',
        ]
          .filter(Boolean)
          .join(' ');

        return (
          <button
            key={square}
            type="button"
            className={className}
            aria-label={squareAriaLabel(square, { piece, ...visual }, locale)}
            aria-pressed={visual.selected}
            disabled={!interactive}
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
                className="piece-holder"
                draggable={piece.color === myColor}
                onDragStart={(event) => event.dataTransfer.setData('text/plain', square)}
              >
                <Piece type={piece.type} color={piece.color} />
              </span>
            )}
            {showRank && (
              <span className="square__coord square__coord--rank" aria-hidden="true">
                {square[1]}
              </span>
            )}
            {showFile && (
              <span className="square__coord square__coord--file" aria-hidden="true">
                {square[0]}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
