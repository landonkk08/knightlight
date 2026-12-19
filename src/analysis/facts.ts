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
  | { kind: 'fork'; targets: [PieceRef, PieceRef] }
  | { kind: 'pin'; front: PieceRef; back: PieceRef }
  | { kind: 'skewer'; front: PieceRef; back: PieceRef }
  | { kind: 'discovered'; moved: PieceSymbol; attacker: PieceRef; target: PieceRef }
  | { kind: 'trapped'; piece: PieceRef }
  | { kind: 'underAttack'; piece: PieceRef }
  | { kind: 'hanging'; piece: PieceRef }
  // What the player's own move allowed (myMoveFacts).
  | { kind: 'allowsMate'; inMoves: number; replySan: string }
  | { kind: 'losesPiece'; piece: PieceRef; replySan: string }
  | { kind: 'nowHanging'; piece: PieceRef }
  | { kind: 'leftHanging'; piece: PieceRef }
  // What a suggested move does (ideaFacts).
  | { kind: 'mate' }
  | { kind: 'attacks'; piece: PieceRef }
  | { kind: 'defends'; piece: PieceRef };

export type FactKind = Fact['kind'];
