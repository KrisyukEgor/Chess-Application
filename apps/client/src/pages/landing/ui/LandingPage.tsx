import type { Color, PieceType } from '@chess/shared';
import { Link } from 'react-router-dom';

import { ru } from '@/shared/i18n';
import { ROUTES } from '@/shared/lib';
import { LanguageToggle, Piece, ThemeToggle } from '@/shared/ui';

import styles from './LandingPage.module.css';

const PREVIEW_ROWS = [
  'r.bqk.nr',
  'pppp.ppp',
  '..n.....',
  '..b.p...',
  '..B.P...',
  '.....N..',
  'PPPP.PPP',
  'RN.QKB.R',
];

const PREVIEW_LAST_MOVE = new Set(['f8', 'c5']);
const FILES = 'abcdefgh';
const PIECE_TYPES: Record<string, PieceType> = {
  p: 'p',
  n: 'n',
  b: 'b',
  r: 'r',
  q: 'q',
  k: 'k',
};

const FEATURES = [
  { index: '01', ...ru.landing.features.rooms },
  { index: '02', ...ru.landing.features.clocks },
  { index: '03', ...ru.landing.features.archive },
];

function BoardPreview() {
  return (
    <div className={styles.board} aria-hidden="true">
      {PREVIEW_ROWS.flatMap((row, rowIndex) =>
        Array.from(row).map((cell, colIndex) => {
          const square = `${FILES[colIndex]}${8 - rowIndex}`;
          const dark = (rowIndex + colIndex) % 2 === 1;
          const isPiece = cell !== '.';
          const pieceType = isPiece ? PIECE_TYPES[cell.toLowerCase()] : null;
          const pieceColor: Color = cell === cell.toUpperCase() ? 'w' : 'b';
          const classes = [
            styles.square,
            dark ? styles.squareDark : styles.squareLight,
            PREVIEW_LAST_MOVE.has(square) ? styles.squareLast : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <span key={square} className={classes}>
              {pieceType && <Piece type={pieceType} color={pieceColor} className={styles.piece} />}
            </span>
          );
        }),
      )}
    </div>
  );
}

export function LandingPage() {
  return (
    <div className={styles.landing}>
      <header className={styles.header}>
        <Link className="brand" to={ROUTES.home}>
          {ru.appName}
        </Link>
        <div className={styles.headerSide}>
          <div className={styles.toggles}>
            <LanguageToggle />
            <ThemeToggle />
          </div>
          <nav className={styles.nav} aria-label={ru.landing.navLabel}>
            <Link className="button button--ghost" to={ROUTES.login}>
              {ru.landing.login}
            </Link>
            <Link className={`button ${styles.primaryCta}`} to={ROUTES.register}>
              {ru.landing.register}
            </Link>
          </nav>
        </div>
      </header>

      <main className={styles.main}>
        <section className={styles.hero}>
          <div className={styles.copy}>
            <p className={styles.eyebrow}>{ru.landing.eyebrow}</p>
            <h1 className={styles.title}>{ru.landing.title}</h1>
            <p className={styles.subtitle}>{ru.landing.subtitle}</p>
            <div className={styles.actions}>
              <Link className={`button button--large ${styles.primaryCta}`} to={ROUTES.register}>
                {ru.landing.start}
              </Link>
              <Link className="button button--ghost button--large" to={ROUTES.login}>
                {ru.landing.login}
              </Link>
            </div>
          </div>
          <div className={styles.visual}>
            <BoardPreview />
          </div>
        </section>

        <section className={styles.features} aria-labelledby="landing-features-title">
          <h2 className={styles.srOnly} id="landing-features-title">
            {ru.landing.featuresLabel}
          </h2>
          {FEATURES.map((feature) => (
            <article className={styles.feature} key={feature.index}>
              <span className={styles.featureIndex}>{feature.index}</span>
              <h3 className={styles.featureTitle}>{feature.title}</h3>
              <p className={styles.featureText}>{feature.text}</p>
            </article>
          ))}
        </section>
      </main>

      <footer className={styles.footer}>
        <span>{ru.appName}</span>
        <Link className={styles.footerLink} to={ROUTES.privacy}>
          {ru.landing.privacy}
        </Link>
      </footer>
    </div>
  );
}
