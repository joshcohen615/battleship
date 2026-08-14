import { describe, expect, it } from 'vitest';
import {
  canPlace,
  coordLabel,
  createEmptyBoard,
  inBounds,
  isFleetComplete,
  isFleetDestroyed,
  key,
  occupiedKeys,
  placeShip,
  randomBoard,
  removeShip,
  renderBoard,
  shipAt,
  shipCells,
  spanCells,
} from './board';
import { BOARD_SIZE, SHIP_SPECS, TOTAL_SHIP_CELLS } from './constants';
import { createRng } from './rng';
import { applyAttack } from './attack';
import type { Board } from './types';

function boardWithCarrier(): Board {
  return placeShip(createEmptyBoard(), 'carrier', { row: 0, col: 0 }, 'horizontal');
}

describe('coordinates', () => {
  it('labels coordinates as column letter + 1-based row', () => {
    expect(coordLabel({ row: 0, col: 0 })).toBe('A1');
    expect(coordLabel({ row: 6, col: 1 })).toBe('B7');
    expect(coordLabel({ row: 9, col: 9 })).toBe('J10');
  });

  it('detects in-bounds coordinates', () => {
    expect(inBounds({ row: 0, col: 0 })).toBe(true);
    expect(inBounds({ row: 9, col: 9 })).toBe(true);
    expect(inBounds({ row: -1, col: 0 })).toBe(false);
    expect(inBounds({ row: 0, col: BOARD_SIZE })).toBe(false);
  });

  it('expands a ship span in both orientations', () => {
    expect(spanCells({ row: 2, col: 3 }, 3, 'horizontal')).toEqual([
      { row: 2, col: 3 },
      { row: 2, col: 4 },
      { row: 2, col: 5 },
    ]);
    expect(spanCells({ row: 2, col: 3 }, 3, 'vertical')).toEqual([
      { row: 2, col: 3 },
      { row: 3, col: 3 },
      { row: 4, col: 3 },
    ]);
  });
});

describe('ship placement validation', () => {
  it('accepts a valid placement and records the ship', () => {
    const board = boardWithCarrier();
    expect(board.ships).toHaveLength(1);
    expect(shipCells(board.ships[0])).toHaveLength(5);
    expect(shipAt(board, { row: 0, col: 4 })?.kind).toBe('carrier');
    expect(shipAt(board, { row: 1, col: 4 })).toBeNull();
  });

  it('rejects placements that extend past the right edge', () => {
    const board = createEmptyBoard();
    expect(canPlace(board, 'carrier', { row: 0, col: 6 }, 'horizontal')).toEqual({
      ok: false,
      reason: 'out-of-bounds',
    });
    expect(canPlace(board, 'carrier', { row: 0, col: 5 }, 'horizontal')).toEqual({
      ok: true,
    });
  });

  it('rejects placements that extend past the bottom edge', () => {
    const board = createEmptyBoard();
    expect(canPlace(board, 'battleship', { row: 7, col: 0 }, 'vertical')).toEqual({
      ok: false,
      reason: 'out-of-bounds',
    });
    expect(canPlace(board, 'battleship', { row: 6, col: 0 }, 'vertical')).toEqual({
      ok: true,
    });
  });

  it('rejects negative origins', () => {
    expect(canPlace(createEmptyBoard(), 'destroyer', { row: -1, col: 0 }, 'horizontal')).toEqual(
      { ok: false, reason: 'out-of-bounds' },
    );
  });

  it('rejects overlapping placements, including crossing ships', () => {
    const board = boardWithCarrier();
    expect(canPlace(board, 'destroyer', { row: 0, col: 4 }, 'horizontal')).toEqual({
      ok: false,
      reason: 'overlap',
    });
    expect(canPlace(board, 'cruiser', { row: 0, col: 2 }, 'vertical')).toEqual({
      ok: false,
      reason: 'overlap',
    });
    expect(canPlace(board, 'cruiser', { row: 1, col: 2 }, 'vertical')).toEqual({ ok: true });
  });

  it('allows ships to sit directly alongside each other', () => {
    const board = boardWithCarrier();
    expect(canPlace(board, 'battleship', { row: 1, col: 0 }, 'horizontal')).toEqual({
      ok: true,
    });
  });

  it('refuses to place the same ship kind twice', () => {
    const board = boardWithCarrier();
    expect(canPlace(board, 'carrier', { row: 5, col: 0 }, 'horizontal')).toEqual({
      ok: false,
      reason: 'duplicate-ship',
    });
  });

  it('throws when placeShip is called with an invalid placement', () => {
    const board = boardWithCarrier();
    expect(() => placeShip(board, 'cruiser', { row: 0, col: 0 }, 'horizontal')).toThrow(
      /overlap/,
    );
    expect(() => placeShip(board, 'cruiser', { row: 0, col: 9 }, 'horizontal')).toThrow(
      /out-of-bounds/,
    );
  });

  it('removes a placed ship', () => {
    expect(removeShip(boardWithCarrier(), 'carrier').ships).toHaveLength(0);
  });
});

describe('random placement', () => {
  it('always produces a complete, non-overlapping, in-bounds fleet', () => {
    for (let seed = 0; seed < 300; seed += 1) {
      const board = randomBoard(createRng(seed));
      expect(isFleetComplete(board)).toBe(true);
      expect(board.ships.map((s) => s.kind).sort()).toEqual(
        SHIP_SPECS.map((s) => s.kind).sort(),
      );
      const cells = board.ships.flatMap(shipCells);
      expect(cells.every(inBounds)).toBe(true);
      expect(occupiedKeys(board).size).toBe(TOTAL_SHIP_CELLS);
      expect(cells).toHaveLength(TOTAL_SHIP_CELLS);
    }
  });

  it('is deterministic for a given seed', () => {
    expect(randomBoard(createRng(42))).toEqual(randomBoard(createRng(42)));
    expect(randomBoard(createRng(42))).not.toEqual(randomBoard(createRng(43)));
  });
});

describe('win detection', () => {
  it('reports a fleet destroyed only once every ship has sunk', () => {
    let board = placeShip(createEmptyBoard(), 'destroyer', { row: 0, col: 0 }, 'horizontal');
    board = placeShip(board, 'cruiser', { row: 2, col: 0 }, 'horizontal');
    expect(isFleetDestroyed(board)).toBe(false);

    for (const coord of [
      { row: 0, col: 0 },
      { row: 0, col: 1 },
      { row: 2, col: 0 },
      { row: 2, col: 1 },
    ]) {
      board = applyAttack(board, coord).board;
    }
    expect(isFleetDestroyed(board)).toBe(false);

    board = applyAttack(board, { row: 2, col: 2 }).board;
    expect(isFleetDestroyed(board)).toBe(true);
  });

  it('does not treat an empty board as destroyed', () => {
    expect(isFleetDestroyed(createEmptyBoard())).toBe(false);
  });
});

describe('renderBoard', () => {
  it('hides unsunk ships when they are not revealed', () => {
    let board = placeShip(createEmptyBoard(), 'destroyer', { row: 0, col: 0 }, 'horizontal');
    board = applyAttack(board, { row: 0, col: 0 }).board;
    board = applyAttack(board, { row: 5, col: 5 }).board;

    const hidden = renderBoard(board, false);
    expect(hidden[0][0]).toBe('hit');
    expect(hidden[0][1]).toBe('empty');
    expect(hidden[5][5]).toBe('miss');

    const revealed = renderBoard(board, true);
    expect(revealed[0][1]).toBe('ship');
  });

  it('marks every cell of a sunk ship as sunk, even when hidden', () => {
    let board = placeShip(createEmptyBoard(), 'destroyer', { row: 3, col: 3 }, 'vertical');
    board = applyAttack(board, { row: 3, col: 3 }).board;
    board = applyAttack(board, { row: 4, col: 3 }).board;
    const view = renderBoard(board, false);
    expect(view[3][3]).toBe('sunk');
    expect(view[4][3]).toBe('sunk');
  });

  it('keys cells consistently', () => {
    expect(key({ row: 3, col: 7 })).toBe('3,7');
  });
});
