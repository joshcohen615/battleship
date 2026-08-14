import { inBounds, isFleetDestroyed, isSunk, key, shipAt } from './board';
import type { Attack, Board, Coord, Ship } from './types';

export function hasBeenFiredAt(board: Board, coord: Coord): boolean {
  return board.shots[key(coord)] !== undefined;
}

/** A shot is legal when it is on the board and the cell has not been fired at. */
export function canAttack(board: Board, coord: Coord): boolean {
  return inBounds(coord) && !hasBeenFiredAt(board, coord);
}

/**
 * Fires at `coord`, returning the updated board and the outcome. Throws on an
 * illegal shot so that a duplicate shot can never silently waste a turn.
 */
export function applyAttack(
  board: Board,
  coord: Coord,
): { board: Board; attack: Attack } {
  if (!inBounds(coord)) {
    throw new Error(`Attack out of bounds: ${coord.row},${coord.col}`);
  }
  if (hasBeenFiredAt(board, coord)) {
    throw new Error(`Cell already attacked: ${coord.row},${coord.col}`);
  }

  const target = shipAt(board, coord);
  if (!target) {
    return {
      board: { ...board, shots: { ...board.shots, [key(coord)]: 'miss' } },
      attack: { coord, result: 'miss', sunk: null },
    };
  }

  const hitShip: Ship = { ...target, hits: [...target.hits, coord] };
  const nextBoard: Board = {
    ships: board.ships.map((ship) => (ship.kind === target.kind ? hitShip : ship)),
    shots: { ...board.shots, [key(coord)]: 'hit' },
  };
  return {
    board: nextBoard,
    attack: { coord, result: 'hit', sunk: isSunk(hitShip) ? hitShip.kind : null },
  };
}

export { isFleetDestroyed };
