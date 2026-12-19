// Shapes returned by chess.com's public API (only the fields we use).

export type Side = { username: string; rating: number; result: string };

export type ChessComGame = {
  url: string;
  pgn: string;
  time_control: string;
  time_class: 'bullet' | 'blitz' | 'rapid' | 'daily';
  rules: string;
  end_time: number; // seconds since 1970
  white: Side;
  black: Side;
};
