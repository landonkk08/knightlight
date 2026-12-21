import type { PieceSymbol, Square } from 'chess.js';

/** A piece on a square. */
export type PieceRef = { type: PieceSymbol; square: Square };

/**
 * Something a move does, found by the rules. Facts carry no wording or point of view:
 * the voice layer (src/voice) decides how to say them and to whom.
 */
export type Fact =
  // What an opponent's move does (opponentFacts), also reused for what a move does (ideaFacts).
  | { kind: 'forcedMate'; inMoves: number }
  | { kind: 'threatensMate'; backRank: boolean }
  | { kind: 'check' }
  | { kind: 'captures'; piece: PieceRef }
  // `takeable`: the forking piece, when taking it is the player's best reply.
  | { kind: 'fork'; targets: [PieceRef, PieceRef]; takeable?: PieceRef }
  | { kind: 'pin'; front: PieceRef; back: PieceRef }
  | { kind: 'skewer'; front: PieceRef; back: PieceRef }
  | { kind: 'discovered'; moved: PieceSymbol; attacker: PieceRef; target: PieceRef }
  | { kind: 'trapped'; piece: PieceRef }
  | { kind: 'underAttack'; piece: PieceRef }
  | { kind: 'hanging'; piece: PieceRef }
  // What the player's own move allowed (myMoveFacts).
  | { kind: 'allowsMate'; inMoves: number; replySan: string }
  | { kind: 'losesPiece'; piece: PieceRef; replySan: string }
  // `defended`: guarded, but something cheaper attacks it.
  | { kind: 'nowHanging'; piece: PieceRef; defended: boolean }
  | { kind: 'leftHanging'; piece: PieceRef }
  // No other reason found: what the opponent's best answer does (facts from the opponent's side).
  | { kind: 'allowsReply'; replySan: string; does: Fact[] }
  // The move ended the game level.
  | { kind: 'draw'; how: 'repetition' | 'stalemate' }
  // What a suggested move does (ideaFacts); also the player's own checkmate.
  | { kind: 'mate' }
  | { kind: 'attacks'; piece: PieceRef }
  | { kind: 'defends'; piece: PieceRef };

export type FactKind = Fact['kind'];
