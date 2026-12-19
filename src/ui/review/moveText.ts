import type { Ply } from '../../game/parseGame';

/** "2. Nf3" for White, "2… Nc6" for Black, using the move number in the position before the move. */
export function moveLabel(ply: Ply): string {
  const moveNo = Number(ply.fenBefore.split(' ')[5] ?? '1');
  return `${moveNo}${ply.color === 'w' ? '.' : '…'} ${ply.san}`;
}
