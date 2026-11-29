import type { Color, PieceType } from '@chess/shared';
import type { ReactNode } from 'react';

interface PieceProps {
  type: PieceType;
  color: Color;
  className?: string;
}

// Один силуэт на тип фигуры: все фигуры занимают одинаковую площадь и выравниваются по одной оптике.
const SHAPES: Record<PieceType, ReactNode> = {
  p: (
    <>
      <circle cx="50" cy="24" r="13" />
      <path d="M50 38c-10 0-15 8-11 16l6 16H36c-5 0-8 4-8 8v8h44v-8c0-4-3-8-8-8H55l6-16c4-8-1-16-11-16z" />
    </>
  ),
  r: (
    <>
      <path d="M20 16h14v12h12V16h12v12h12V16h14v24l-9 8v18H29V48l-9-8z" />
      <path d="M24 68h52v9H24z" />
    </>
  ),
  n: (
    <>
      <path d="M30 82h44v8H26v-8z" />
      <path d="M38 78c1-14 5-23 13-33l-7-11 8-5 5 9 12-12 8 7-8 16c8 9 11 18 10 29z" />
    </>
  ),
  b: (
    <>
      <path d="M50 9c9 9 14 17 14 25 0 7-4 13-9 17l11 21H34l11-21c-5-4-9-10-9-17 0-8 5-16 14-25z" />
      <path d="M28 74h44v8H28z" />
    </>
  ),
  q: (
    <>
      <path d="M16 32l10 12 10-18 14 22 14-22 10 18 10-12-7 28H23z" />
      <path d="M30 60h40l6 16H24z" />
      <path d="M18 80h64v8H18z" />
    </>
  ),
  k: (
    <>
      <path d="M46 8h8v10h11v8H55v9H45v-9H35v-8h11z" />
      <path d="M27 38h46l-5 18H32z" />
      <path d="M31 56h38l7 24H24z" />
      <path d="M18 82h64v8H18z" />
    </>
  ),
};

export function Piece({ type, color, className = '' }: PieceProps) {
  return (
    <svg
      className={`piece piece--${color} ${className}`.trim()}
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
    >
      {SHAPES[type]}
    </svg>
  );
}
