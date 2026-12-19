import { useState, type FormEvent } from 'react';

export function UsernameScreen({ onSubmit, error }: { onSubmit: (username: string) => void; error?: string }) {
  const [value, setValue] = useState('');
  const trimmed = value.trim();

  function submit(e: FormEvent) {
    e.preventDefault();
    if (trimmed) onSubmit(trimmed);
  }

  return (
    <main className="screen narrow">
      <h1>Chess Review</h1>
      <p className="muted">Review your chess.com games move by move.</p>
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
    </main>
  );
}
