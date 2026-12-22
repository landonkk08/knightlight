# Chess Review

Review your chess.com games move by move, with feedback in plain English.

Type a chess.com username, pick a game, and the app grades every move, explains what went wrong and shows a better move. Everything runs in your browser: games come from chess.com's public API, and the Stockfish engine runs on your own device. Your username and games aren't stored.

Not affiliated with chess.com.

## Run it locally

```
npm install
npm run dev
```

Run the tests with `npm test`, and make a production build with `npm run build`.

## Credits

- [Stockfish.js](https://github.com/nmrugg/stockfish.js) 19.0.2, based on [Stockfish](https://github.com/official-stockfish/Stockfish), is licensed under GPL-3.0. It's installed from npm and served unmodified, with its license next to it.
- [chess.js](https://github.com/jhlywa/chess.js), [react-chessboard](https://github.com/Clariity/react-chessboard) and [React](https://react.dev).
- Fonts: Sora and JetBrains Mono, both under the SIL Open Font License.
