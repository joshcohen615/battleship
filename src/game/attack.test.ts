import { describe, expect, it } from 'vitest';
import { applyAttack, canAttack, hasBeenFiredAt } from './attack';
import { createEmptyBoard, isSunk, placeShip } from './board';
import type { Board } from './types';

function board(): Board {
  let next = placeShip(createEmptyBoard(), 'cruiser', { row: 4, col: 4 }, 'horizontal');
  next = placeShip(next, 'destroyer', { row: 0, col: 0 }, 'vertical');
  return next;
}

describe('hit and miss detection', () => {
  it('records a miss on empty water', () => {
    const { board: next, attack } = applyAttack(board(), { row: 9, col: 9 });
    expect(attack).toEqual({ coord: { row: 9, col: 9 }, result: 'miss', sunk: null });
    expect(next.shots['9,9']).toBe('miss');
    expect(next.ships.every((ship) => ship.hits.length === 0)).toBe(true);
  });

  it('records a hit on a ship cell without sinking it', () => {
    const { board: next, attack } = applyAttack(board(), { row: 4, col: 5 });
    expect(attack.result).toBe('hit');
    expect(attack.sunk).toBeNull();
    expect(next.shots['4,5']).toBe('hit');
    const cruiser = next.ships.find((ship) => ship.kind === 'cruiser');
    expect(cruiser?.hits).toEqual([{ row: 4, col: 5 }]);
    expect(isSunk(cruiser!)).toBe(false);
  });

  it('does not mutate the board it is given', () => {
    const original = board();
    applyAttack(original, { row: 4, col: 4 });
    expect(original.shots).toEqual({});
    expect(original.ships.every((ship) => ship.hits.length === 0)).toBe(true);
  });
});

describe('sinking ships', () => {
  it('reports the ship kind on the shot that sinks it', () => {
    let current = board();
    const first = applyAttack(current, { row: 0, col: 0 });
    current = first.board;
    expect(first.attack.sunk).toBeNull();

    const second = applyAttack(current, { row: 1, col: 0 });
    expect(second.attack.sunk).toBe('destroyer');
    expect(isSunk(second.board.ships.find((s) => s.kind === 'destroyer')!)).toBe(true);
    // The other ship is untouched.
    expect(second.board.ships.find((s) => s.kind === 'cruiser')!.hits).toEqual([]);
  });

  it('needs every cell of a ship to be hit before it sinks', () => {
    let current = board();
    current = applyAttack(current, { row: 4, col: 4 }).board;
    current = applyAttack(current, { row: 4, col: 6 }).board;
    expect(isSunk(current.ships.find((s) => s.kind === 'cruiser')!)).toBe(false);
    const last = applyAttack(current, { row: 4, col: 5 });
    expect(last.attack.sunk).toBe('cruiser');
  });
});

describe('illegal shots', () => {
  it('rejects a repeated shot', () => {
    const first = applyAttack(board(), { row: 2, col: 2 }).board;
    expect(hasBeenFiredAt(first, { row: 2, col: 2 })).toBe(true);
    expect(canAttack(first, { row: 2, col: 2 })).toBe(false);
    expect(() => applyAttack(first, { row: 2, col: 2 })).toThrow(/already attacked/);
  });

  it('rejects out-of-bounds shots', () => {
    expect(canAttack(board(), { row: 10, col: 0 })).toBe(false);
    expect(() => applyAttack(board(), { row: -1, col: 0 })).toThrow(/out of bounds/);
  });
});
