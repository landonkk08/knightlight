import { useState, type FormEvent } from 'react';
import { Logo } from './Logo';

export function UsernameScreen({ onSubmit, error }: { onSubmit: (username: string) => void; error?: string }) {
  const [value, setValue] = useState('');
  const trimmed = value.trim();

  function submit(e: FormEvent) {
    e.preventDefault();
    if (trimmed) onSubmit(trimmed);
  }

  return (
    <main className="screen narrow start">
      <div className="hero">
        <Logo size={112} />
        <h1>Knightlight</h1>
        <p className="muted">Shine a light on your chess games.</p>
      </div>
      <form className="stack" onSubmit={submit}>
        <label htmlFor="username">chess.com username</label>
        <input
          id="username"
          className="input"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="button primary" type="submit" disabled={!trimmed}>
          Show my games
        </button>
      </form>
      <footer className="credits muted">
        <p>Your games are analyzed on your own device by Stockfish.js 19, which is free software under the GPL-3.0 license.</p>
        <p>
          <a href={`${import.meta.env.BASE_URL}engine/COPYING.txt`}>Stockfish license</a>{' · '}
          <a href="https://github.com/nmrugg/stockfish.js">Stockfish source code</a>{' · '}
          <a href={`${import.meta.env.BASE_URL}licenses.txt`}>Other licenses</a>
        </p>
        <p>Not affiliated with chess.com.</p>
      </footer>
    </main>
  );
}
