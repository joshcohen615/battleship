import { describe, expect, it } from 'vitest';
import {
  createAiState,
  hasFiredAt,
  nextAiMove,
  recordAiResult,
  type AiState,
} from './ai';
import { applyAttack } from './attack';
import {
  createEmptyBoard,
  isAdjacent,
  isFleetDestroyed,
  key,
  placeShip,
  randomBoard,
  shipAt,
  shipCells,
} from './board';
import { BOARD_SIZE, TOTAL_SHIP_CELLS } from './constants';
import { createRng } from './rng';
import type { Board, Coord } from './types';

/** Plays a full AI-only game against `board`, returning every shot fired. */
function playOut(board: Board, seed: number): { shots: Coord[]; finalBoard: Board } {
  let state = createAiState();
  let current = board;
  const shots: Coord[] = [];

  for (let turn = 0; turn < BOARD_SIZE * BOARD_SIZE; turn += 1) {
    if (isFleetDestroyed(current)) break;
    const rng = createRng(seed + turn);
    const coord = nextAiMove(state, rng);
    shots.push(coord);
    const { board: next, attack } = applyAttack(current, coord);
    const sunk = attack.sunk ? shipAt(next, coord) : null;
    state = recordAiResult(state, attack, sunk ? shipCells(sunk) : []);
    current = next;
  }
  return { shots, finalBoard: current };
}

describe('AI never fires at the same coordinate twice', () => {
  it('holds across full games on many different fleets', () => {
    for (let seed = 0; seed < 60; seed += 1) {
      const { shots, finalBoard } = playOut(randomBoard(createRng(seed)), seed * 977);
      const unique = new Set(shots.map(key));
      expect(unique.size).toBe(shots.length);
      expect(isFleetDestroyed(finalBoard)).toBe(true);
    }
  });

  it('can exhaust the whole board without repeating a cell', () => {
    let state = createAiState();
    const seen = new Set<string>();
    for (let i = 0; i < BOARD_SIZE * BOARD_SIZE; i += 1) {
      const coord = nextAiMove(state, createRng(i + 1));
      expect(seen.has(key(coord))).toBe(false);
      seen.add(key(coord));
      state = recordAiResult(state, { coord, result: 'miss', sunk: null });
    }
    expect(seen.size).toBe(100);
    expect(() => nextAiMove(state, createRng(1))).toThrow(/no cells left/);
  });

  it('hunts on a parity mask while it has no leads', () => {
    let state = createAiState();
    for (let i = 0; i < 50; i += 1) {
      const coord = nextAiMove(state, createRng(i * 31 + 7));
      expect((coord.row + coord.col) % 2).toBe(0);
      state = recordAiResult(state, { coord, result: 'miss', sunk: null });
    }
  });
});

describe('AI targeting after a hit', () => {
  it('queues the orthogonal neighbours of a hit and fires at one of them next', () => {
    const hit: Coord = { row: 4, col: 4 };
    const state = recordAiResult(createAiState(), { coord: hit, result: 'hit', sunk: null });

    expect(state.queue).toHaveLength(4);
    expect(state.queue.every((coord) => isAdjacent(coord, hit))).toBe(true);

    const next = nextAiMove(state, createRng(5));
    expect(isAdjacent(next, hit)).toBe(true);
  });

  it('does not queue cells off the board or already fired at', () => {
    let state: AiState = { fired: [key({ row: 0, col: 1 })], queue: [], openHits: [] };
    state = recordAiResult(state, { coord: { row: 0, col: 0 }, result: 'hit', sunk: null });
    expect(state.queue).toEqual([{ row: 1, col: 0 }]);
  });

  it('prefers continuing the line once two hits are collinear', () => {
    let state = recordAiResult(createAiState(), {
      coord: { row: 4, col: 4 },
      result: 'hit',
      sunk: null,
    });
    state = recordAiResult(state, { coord: { row: 4, col: 5 }, result: 'hit', sunk: null });

    const next = nextAiMove(state, createRng(9));
    expect(next.row).toBe(4);
    expect([3, 6]).toContain(next.col);
  });

  it('finishes off a ship it has found within a few shots', () => {
    const board = placeShip(createEmptyBoard(), 'cruiser', { row: 5, col: 2 }, 'horizontal');
    let current = applyAttack(board, { row: 5, col: 3 }).board;
    let state = recordAiResult(createAiState(), {
      coord: { row: 5, col: 3 },
      result: 'hit',
      sunk: null,
    });

    let sank = false;
    for (let i = 0; i < 6 && !sank; i += 1) {
      const coord = nextAiMove(state, createRng(i + 1));
      const { board: next, attack } = applyAttack(current, coord);
      current = next;
      const sunkShip = attack.sunk ? shipAt(next, coord) : null;
      state = recordAiResult(state, attack, sunkShip ? shipCells(sunkShip) : []);
      sank = attack.sunk === 'cruiser';
    }
    expect(sank).toBe(true);
  });
});

describe('AI target queue after a sinking', () => {
  it('drops leftover targets of the sunk ship and returns to hunting', () => {
    let state = recordAiResult(createAiState(), {
      coord: { row: 0, col: 0 },
      result: 'hit',
      sunk: null,
    });
    state = recordAiResult(
      state,
      { coord: { row: 0, col: 1 }, result: 'hit', sunk: 'destroyer' },
      [
        { row: 0, col: 0 },
        { row: 0, col: 1 },
      ],
    );

    expect(state.openHits).toEqual([]);
    expect(state.queue).toEqual([]);
  });

  it('keeps targets that are justified by a hit on a different, still-floating ship', () => {
    // Two ships side by side: a destroyer on row 0 and a submarine on row 1.
    let state = createAiState();
    // Hit the submarine at B2 first: its neighbours get queued.
    state = recordAiResult(state, { coord: { row: 1, col: 1 }, result: 'hit', sunk: null });
    // Then hit and sink the destroyer at A1-B1.
    state = recordAiResult(state, { coord: { row: 0, col: 0 }, result: 'hit', sunk: null });
    state = recordAiResult(
      state,
      { coord: { row: 0, col: 1 }, result: 'hit', sunk: 'destroyer' },
      [
        { row: 0, col: 0 },
        { row: 0, col: 1 },
      ],
    );

    // The submarine hit is still open, so its untried neighbours must survive.
    expect(state.openHits).toEqual([{ row: 1, col: 1 }]);
    expect(state.queue).toEqual(
      expect.arrayContaining([
        { row: 2, col: 1 },
        { row: 1, col: 0 },
        { row: 1, col: 2 },
      ]),
    );
    expect(state.queue.every((coord) => isAdjacent(coord, { row: 1, col: 1 }))).toBe(true);
    expect(hasFiredAt(state, { row: 0, col: 1 })).toBe(true);
  });

  it('beats a purely random shooter on average', () => {
    let smart = 0;
    let random = 0;
    const games = 25;

    for (let seed = 0; seed < games; seed += 1) {
      const fleet = randomBoard(createRng(seed));
      smart += playOut(fleet, seed * 131 + 3).shots.length;

      // Baseline: shuffle all cells and fire in that order.
      const rng = createRng(seed * 977 + 11);
      const cells: Coord[] = [];
      for (let row = 0; row < BOARD_SIZE; row += 1) {
        for (let col = 0; col < BOARD_SIZE; col += 1) cells.push({ row, col });
      }
      for (let i = cells.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rng.next() * (i + 1));
        [cells[i], cells[j]] = [cells[j], cells[i]];
      }
      let board = fleet;
      let shots = 0;
      for (const coord of cells) {
        if (isFleetDestroyed(board)) break;
        board = applyAttack(board, coord).board;
        shots += 1;
      }
      random += shots;
    }

    expect(smart / games).toBeLessThan(random / games);
    expect(smart / games).toBeGreaterThanOrEqual(TOTAL_SHIP_CELLS);
  });
});
