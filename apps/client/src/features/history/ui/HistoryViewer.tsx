import type { Color, GameHistoryDetailDto } from '@chess/shared';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  formatClock,
  formatMove,
  type Notation,
  parseBoard,
  squareName,
} from '@/entities/game';
import { exportPgn } from '@/entities/history';
import { parseListParams, serializeListParams } from '@/features/history/model/journal';
import { useHistory } from '@/features/history/model/use-history';
import { getLocale, ru } from '@/shared/i18n';
import { Piece } from '@/shared/ui';

import styles from './HistoryList.module.css';

const STANDARD_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const SPEEDS = [
  { label: '0.5×', ms: 2000 },
  { label: '1×', ms: 1000 },
  { label: '2×', ms: 500 },
];

function download(text: string, name: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

// Клетки хранятся абсолютными индексами, стрелка рисуется в текущем порядке отображения.
function arrowPoint(index: number, flipped: boolean): { x: number; y: number } {
  const position = flipped ? 63 - index : index;
  return {
    x: ((position % 8) + 0.5) * 12.5,
    y: (Math.floor(position / 8) + 0.5) * 12.5,
  };
}

interface HistoryViewerProps {
  detail: GameHistoryDetailDto;
  back: string;
}

export function HistoryViewer({ detail, back }: HistoryViewerProps) {
  const navigate = useNavigate();
  const [ply, setPly] = useState(detail.state.moves.length);
  const [flipped, setFlipped] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [exportError, setExportError] = useState('');
  const [notation, setNotation] = useState<Notation>('san');
  const [speedMs, setSpeedMs] = useState(1000);
  const russian = getLocale() === 'ru';
  const [arrowFrom, setArrowFrom] = useState<number | null>(null);
  const [arrow, setArrow] = useState<{ from: number; to: number } | null>(null);
  const moves = detail.state.moves;
  const backQuery = serializeListParams(parseListParams(back));
  const list = useHistory(parseListParams(back));
  const index = list.data?.items.findIndex((item) => item.id === detail.id) ?? -1;
  const previous = index > 0 ? list.data?.items[index - 1] : undefined;
  const next = index >= 0 ? list.data?.items[index + 1] : undefined;

  useEffect(() => setPly(moves.length), [detail.id, moves.length]);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setPly((current) => {
        if (current >= moves.length) {
          setPlaying(false);
          return current;
        }
        return current + 1;
      });
    }, speedMs);
    return () => window.clearInterval(timer);
  }, [playing, moves.length, speedMs]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) return;
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      setPlaying(false);
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setPly((current) => Math.max(0, current - 1));
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        setPly((current) => Math.min(moves.length, current + 1));
      } else if (event.key === 'Home') {
        event.preventDefault();
        setPly(0);
      } else if (event.key === 'End') {
        event.preventDefault();
        setPly(moves.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moves.length]);

  const fen = ply === 0 ? detail.initialFen ?? STANDARD_FEN : moves[ply - 1].fenAfter;
  const board = parseBoard(fen);
  const lastMove = ply > 0 ? moves[ply - 1] : undefined;
  const mover = (fen.split(' ')[1] ?? 'w') as Color;
  const clockFor = (color: Color): number | undefined => {
    for (let index = ply - 1; index >= 0; index -= 1) {
      const move = moves[index];
      const movedColor = index % 2 === 0 ? 'w' : 'b';
      if (movedColor === color) {
        return color === 'w' ? move.whiteTimeMs : move.blackTimeMs;
      }
    }
    return detail.timeControl ? detail.timeControl.minutes * 60_000 : undefined;
  };
  const checkSquare =
    ply > 0 && moves[ply - 1].san.includes('+')
      ? (() => {
          const king = board.findIndex((piece) => piece?.type === 'k' && piece.color !== mover);
          return king < 0 ? null : squareName(king);
        })()
      : null;
  const order = board.map((_, index) => index);
  if (flipped) order.reverse();

  const handleSquareClick = (index: number) => {
    if (arrow) {
      setArrow(null);
      setArrowFrom(null);
      return;
    }
    if (arrowFrom === null) {
      setArrowFrom(index);
      return;
    }
    if (arrowFrom === index) {
      setArrowFrom(null);
      return;
    }
    setArrow({ from: arrowFrom, to: index });
    setArrowFrom(null);
  };

  const goTo = (id?: string) => {
    if (!id) return;
    navigate(`/history/${id}${backQuery ? `?back=${encodeURIComponent(backQuery)}` : ''}`);
  };

  const start = arrow ? arrowPoint(arrow.from, flipped) : null;
  const end = arrow ? arrowPoint(arrow.to, flipped) : null;

  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (ply >= moves.length) setPly(0);
    setPlaying(true);
  };

  return (
    <div className="match-card">
      <div className={styles.journalDetailHead}>
        <div className={styles.journalDetailHeadline}>
          <h2 className={styles.journalDetailTitle}>{ru.history.record}</h2>
          <p className={styles.journalDetailMeta}>
            <time className={styles.journalDetailDate} dateTime={detail.startedAt}>
              {detail.startedAt?.slice(0, 10) ?? ru.history.undated}
            </time>
            <span className={`${styles.journalDetailResult} ${styles[`journalDetailResult--${detail.result}`] ?? ''}`}>
              {ru.history[detail.result]}
            </span>
            <span className={styles.journalDetailControl}>
              {ru.history.timeControl}:{' '}
              {detail.timeControl
                ? `${detail.timeControl.minutes}+${detail.timeControl.incrementSeconds}`
                : '—'}
            </span>
          </p>
        </div>
        <div className={styles.journalDetailNav} role="group" aria-label={ru.history.recordNav}>
          <button
            className="button button--ghost button--small"
            type="button"
            disabled={!previous}
            onClick={() => goTo(previous?.id)}
          >
            ← {ru.history.prevRecord}
          </button>
          <button
            className="button button--ghost button--small"
            type="button"
            disabled={!next}
            onClick={() => goTo(next?.id)}
          >
            {ru.history.nextRecord} →
          </button>
        </div>
      </div>

      <div className="match-board-column">
        <div className="match-board-wrap">
          <div className="match-board" aria-label={ru.game.boardLabel}>
            {order.map((index) => {
              const piece = board[index];
              const square = squareName(index);
              const className = [
                'square',
                (Math.floor(index / 8) + (index % 8)) % 2 === 0 ? 'square--light' : 'square--dark',
                lastMove?.from === square || lastMove?.to === square ? 'square--last' : '',
                checkSquare === square ? 'square--check' : '',
                arrowFrom === index ? 'square--arrow-from' : '',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <button
                  key={square}
                  type="button"
                  className={className}
                  aria-label={square}
                  onClick={() => handleSquareClick(index)}
                >
                  {piece && (
                    <span className="piece-holder">
                      <Piece type={piece.type} color={piece.color} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <svg
            className="board-arrows"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {start && end && (
              <>
                <defs>
                  <marker
                    id="history-arrow-head"
                    viewBox="0 0 10 10"
                    refX="9"
                    refY="5"
                    markerWidth="5"
                    markerHeight="5"
                    orient="auto"
                  >
                    <path className={styles.journalDetailArrowHead} d="M 0 0 L 10 5 L 0 10 z" />
                  </marker>
                </defs>
                <line
                  className={styles.journalDetailArrow}
                  x1={start.x}
                  y1={start.y}
                  x2={end.x}
                  y2={end.y}
                  markerEnd="url(#history-arrow-head)"
                />
              </>
            )}
          </svg>
        </div>
        <p className={styles.journalDetailFinal}>
          <span className={styles.journalDetailFinalLabel}>{ru.history.finalTime}</span>
          <span className={styles.journalDetailFinalClock}>
            <span className={styles.journalDetailSwatch} />
            {detail.whiteName ?? detail.whitePlayerId}
            <strong>{formatClock(clockFor('w'))}</strong>
          </span>
          <span className={styles.journalDetailFinalClock}>
            <span className={[styles.journalDetailSwatch, styles.journalDetailSwatchBlack].filter(Boolean).join(" ")} />
            {detail.blackName ?? detail.blackPlayerId}
            <strong>{formatClock(clockFor('b'))}</strong>
          </span>
        </p>
        <div className="actions">
          <button
            className="button button--ghost button--small"
            type="button"
            disabled={ply === 0}
            onClick={() => {
              setPlaying(false);
              setPly(0);
            }}
          >
            {ru.history.start}
          </button>
          <button
            className="button button--ghost button--small"
            type="button"
            disabled={ply === 0}
            onClick={() => {
              setPlaying(false);
              setPly((current) => current - 1);
            }}
          >
            {ru.history.backMove}
          </button>
          <button
            className="button button--ghost button--small"
            type="button"
            disabled={ply >= moves.length}
            onClick={() => {
              setPlaying(false);
              setPly((current) => current + 1);
            }}
          >
            {ru.history.nextMove}
          </button>
          <button className="button button--ghost button--small" type="button" onClick={togglePlay}>
            {playing ? ru.history.pause : ru.history.play}
          </button>
          <label className="speed-select">
            <span className="field__label">{ru.history.speed}</span>
            <select
              className="field__input"
              value={speedMs}
              onChange={(event) => setSpeedMs(Number(event.target.value))}
            >
              {SPEEDS.map((speed) => (
                <option key={speed.ms} value={speed.ms}>
                  {speed.label}
                </option>
              ))}
            </select>
          </label>
          <button
            className="button button--ghost button--small"
            type="button"
            onClick={() => setFlipped((value) => !value)}
          >
            {ru.game.flip}
          </button>
        </div>
        <p className="room-hint">{ru.history.keyboardHint}</p>
      </div>

      <div className="match-panel">
        <p className="room-hint">
          {detail.category ? ru.profile[detail.category] : '—'} ·{' '}
          {detail.startedAt?.slice(0, 10) ?? ru.history.undated}
        </p>
        <div className="moves-head">
          <h3 className="field__label">{ru.game.moves}</h3>
          <div className="notation-toggle" role="group" aria-label={ru.game.notation}>
            <button
              type="button"
              aria-pressed={notation === 'san'}
              onClick={() => setNotation('san')}
            >
              {ru.game.notationSan}
            </button>
            <button
              type="button"
              aria-pressed={notation === 'uci'}
              onClick={() => setNotation('uci')}
            >
              {ru.game.notationUci}
            </button>
          </div>
        </div>
        <ol className={styles.journalMoves}>
          {moves.map((move, index) => (
            <li key={move.halfmove}>
              <button
                className={index + 1 === ply ? 'journal-moves__active' : undefined}
                type="button"
                aria-current={index + 1 === ply ? 'step' : undefined}
                onClick={() => {
                  setPlaying(false);
                  setPly(index + 1);
                }}
              >
                {index % 2 === 0 ? `${Math.floor(index / 2) + 1}. ` : ''}
                {formatMove(move, notation, russian)}
              </button>
            </li>
          ))}
        </ol>
        <button
          className="button button--ghost button--small"
          type="button"
          onClick={() =>
            exportPgn(detail.id)
              .then((text) => download(text, `${detail.id}.pgn`))
              .catch(() => setExportError(ru.common.unknownError))
          }
        >
          {ru.history.exportOne}
        </button>
        {exportError && <p className="alert alert--error" role="alert">{exportError}</p>}
      </div>
    </div>
  );
}