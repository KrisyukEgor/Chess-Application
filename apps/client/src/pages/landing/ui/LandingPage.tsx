import { Link } from 'react-router-dom';

import { getLocale, ru } from '@/shared/i18n';

const PREVIEW_SQUARES = Array.from({ length: 16 }, (_, idx) => {
  const row = Math.floor(idx / 4);
  const col = idx % 4;
  return (row + col) % 2 === 1;
});

export function LandingPage() {
  const isRu = getLocale() === 'ru';

  return (
    <div className="landing">
      <header className="landing__header">
        <span className="brand">{ru.appName}</span>
        <nav className="landing__nav" aria-label="Auth">
          <Link className="button button--ghost" to="/login">
            {isRu ? 'Войти' : 'Sign in'}
          </Link>
          <Link className="button" to="/register">
            {isRu ? 'Регистрация' : 'Sign up'}
          </Link>
        </nav>
      </header>

      <main className="landing__hero">
        <div className="landing__copy">
          <span className="landing__eyebrow">
            {isRu ? 'Онлайн-шахматы без лишнего шума' : 'Online chess without the clutter'}
          </span>
          <h1 className="landing__title">
            {isRu
              ? 'Играйте в классику и блиц в чистом интерфейсе'
              : 'Play classical and blitz in a clean interface'}
          </h1>
          <p className="landing__subtitle">
            {isRu
              ? 'Создавайте комнаты по коду, следите за временем с точностью до миллисекунд и разбирайте историю партий.'
              : 'Create rooms by code, track clocks with millisecond precision, and review your game history.'}
          </p>
          <div className="landing__actions">
            <Link className="button button--large" to="/register">
              {isRu ? 'Начать играть' : 'Start playing'}
            </Link>
            <Link className="button button--ghost button--large" to="/login">
              {isRu ? 'Войти' : 'Sign in'}
            </Link>
          </div>
        </div>

        <div className="landing__visual" aria-hidden="true">
          <div className="landing-board">
            {PREVIEW_SQUARES.map((dark, i) => (
              <span
                key={i}
                className={`landing-board__sq ${dark ? 'landing-board__sq--dark' : 'landing-board__sq--light'}`}
              />
            ))}
          </div>
        </div>
      </main>

      <section className="landing__features">
        <article className="landing-feature">
          <h2 className="landing-feature__title">
            {isRu ? 'Комнаты по коду' : 'Room codes'}
          </h2>
          <p className="landing-feature__text">
            {isRu
              ? 'Мгновенное создание стола с нужным контролем времени и приглашением друга.'
              : 'Instant table setup with custom time control and friend invites.'}
          </p>
        </article>
        <article className="landing-feature">
          <h2 className="landing-feature__title">
            {isRu ? 'Живые часы и премувы' : 'Live clocks & premoves'}
          </h2>
          <p className="landing-feature__text">
            {isRu
              ? 'Синхронизация по серверу и плавный отклик доски в реальном времени.'
              : 'Server-synced clocks and responsive real-time board.'}
          </p>
        </article>
        <article className="landing-feature">
          <h2 className="landing-feature__title">
            {isRu ? 'Архив партий' : 'Game archive'}
          </h2>
          <p className="landing-feature__text">
            {isRu
              ? 'Полная история ходов в SAN и разбор завершённых игр.'
              : 'Full SAN move history and review of completed games.'}
          </p>
        </article>
      </section>
    </div>
  );
}
