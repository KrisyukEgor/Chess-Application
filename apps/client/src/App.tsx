import type { GameStateDto } from '@chess/shared';
import { useEffect, useState } from 'react';

export default function App() {
  const [gameState, setGameState] = useState<GameStateDto | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/chess/initial-state')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
        return res.json();
      })
      .then((data: GameStateDto) => {
        setGameState(data);
        setLoading(false);
      })
      .catch((err: Error) => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  return (
    <main className="container">
      <header>
        <span className="badge">Chess Monorepo</span>
        <h1 style={{ marginTop: '0.5rem', fontSize: '1.75rem' }}>Chess Platform</h1>
        <p style={{ color: '#94a3b8' }}>React (Vite) + NestJS (Express) + Turborepo + Shared Types</p>
      </header>

      <section className="card">
        <h2 style={{ fontSize: '1.1rem', marginBottom: '0.5rem' }}>Backend & Shared Types Status</h2>
        {loading && <p>Загрузка данных с NestJS сервера...</p>}
        {error && (
          <p style={{ color: '#f87171' }}>
            Сервер не запущен или недоступен ({error}). Запустите backend командой <code>pnpm dev</code> в корне.
          </p>
        )}
        {gameState && (
          <div>
            <p style={{ color: '#4ade80', marginBottom: '0.5rem' }}>✓ Успешно получено состояние от NestJS API</p>
            <pre>{JSON.stringify(gameState, null, 2)}</pre>
          </div>
        )}
      </section>
    </main>
  );
}
