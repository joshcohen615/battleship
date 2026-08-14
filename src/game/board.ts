import { BOARD_SIZE, COLUMN_LABELS, SHIP_SPECS, SHIP_SPEC_BY_KIND } from './constants';
import { pick, randomInt, type Rng } from './rng';
import type {
  Board,
  CellView,
  Coord,
  CoordKey,
  Orientation,
  PlacementCheck,
  Ship,
  ShipKind,
} from './types';

export function key(coord: Coord): CoordKey {
  return `${coord.row},${coord.col}`;
}

export function parseKey(value: string): Coord {
  const [row, col] = value.split(',').map(Number);
  return { row, col };
}

export function sameCoord(a: Coord, b: Coord): boolean {
  return a.row === b.row && a.col === b.col;
}

/** Human-readable coordinate label, e.g. `{row: 6, col: 1}` -> "B7". */
export function coordLabel(coord: Coord): string {
  return `${COLUMN_LABELS[coord.col] ?? '?'}${coord.row + 1}`;
}

export function inBounds(coord: Coord): boolean {
  return (
    Number.isInteger(coord.row) &&
    Number.isInteger(coord.col) &&
    coord.row >= 0 &&
    coord.row < BOARD_SIZE &&
    coord.col >= 0 &&
    coord.col < BOARD_SIZE
  );
}

export function orthogonalNeighbours(coord: Coord): Coord[] {
  return [
    { row: coord.row - 1, col: coord.col },
    { row: coord.row + 1, col: coord.col },
    { row: coord.row, col: coord.col - 1 },
    { row: coord.row, col: coord.col + 1 },
  ].filter(inBounds);
}

export function isAdjacent(a: Coord, b: Coord): boolean {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}

export function allCoords(): Coord[] {
  const coords: Coord[] = [];
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      coords.push({ row, col });
    }
  }
  return coords;
}

/** Every coordinate a ship of `length` occupies when anchored at `origin`. */
export function spanCells(
  origin: Coord,
  length: number,
  orientation: Orientation,
): Coord[] {
  return Array.from({ length }, (_, i) =>
    orientation === 'horizontal'
      ? { row: origin.row, col: origin.col + i }
      : { row: origin.row + i, col: origin.col },
  );
}

export function shipCells(ship: Ship): Coord[] {
  return spanCells(ship.origin, ship.length, ship.orientation);
}

export function occupiedKeys(board: Board): Set<string> {
  const keys = new Set<string>();
  for (const ship of board.ships) {
    for (const cell of shipCells(ship)) {
      keys.add(key(cell));
    }
  }
  return keys;
}

export function createEmptyBoard(): Board {
  return { ships: [], shots: {} };
}

/**
 * Validates a placement against the board edges, the ships already placed and
 * the rule that each ship kind is placed exactly once.
 */
export function canPlace(
  board: Board,
  kind: ShipKind,
  origin: Coord,
  orientation: Orientation,
): PlacementCheck {
  if (board.ships.some((ship) => ship.kind === kind)) {
    return { ok: false, reason: 'duplicate-ship' };
  }
  const cells = spanCells(origin, SHIP_SPEC_BY_KIND[kind].length, orientation);
  if (!cells.every(inBounds)) {
    return { ok: false, reason: 'out-of-bounds' };
  }
  const taken = occupiedKeys(board);
  if (cells.some((cell) => taken.has(key(cell)))) {
    return { ok: false, reason: 'overlap' };
  }
  return { ok: true };
}

export function placeShip(
  board: Board,
  kind: ShipKind,
  origin: Coord,
  orientation: Orientation,
): Board {
  const check = canPlace(board, kind, origin, orientation);
  if (!check.ok) {
    throw new Error(`Cannot place ${kind} at ${coordLabel(origin)}: ${check.reason}`);
  }
  const ship: Ship = {
    kind,
    length: SHIP_SPEC_BY_KIND[kind].length,
    origin,
    orientation,
    hits: [],
  };
  return { ...board, ships: [...board.ships, ship] };
}

export function removeShip(board: Board, kind: ShipKind): Board {
  return { ...board, ships: board.ships.filter((ship) => ship.kind !== kind) };
}

export function shipAt(board: Board, coord: Coord): Ship | null {
  return (
    board.ships.find((ship) =>
      shipCells(ship).some((cell) => sameCoord(cell, coord)),
    ) ?? null
  );
}

export function isSunk(ship: Ship): boolean {
  return ship.hits.length >= ship.length;
}

export function sunkShips(board: Board): Ship[] {
  return board.ships.filter(isSunk);
}

/** True when every ship of the fleet has been sunk (and the fleet is complete). */
export function isFleetDestroyed(board: Board): boolean {
  return board.ships.length > 0 && board.ships.every(isSunk);
}

export function isFleetComplete(board: Board): boolean {
  return board.ships.length === SHIP_SPECS.length;
}

/** Places the whole fleet at random, retrying individual ships until they fit. */
export function randomBoard(rng: Rng): Board {
  let board = createEmptyBoard();
  for (const spec of SHIP_SPECS) {
    let placed = false;
    for (let attempt = 0; attempt < 500 && !placed; attempt += 1) {
      const orientation: Orientation = rng.next() < 0.5 ? 'horizontal' : 'vertical';
      const origin: Coord = {
        row: randomInt(rng, BOARD_SIZE),
        col: randomInt(rng, BOARD_SIZE),
      };
      if (canPlace(board, spec.kind, origin, orientation).ok) {
        board = placeShip(board, spec.kind, origin, orientation);
        placed = true;
      }
    }
    if (!placed) {
      // Exhaustive fallback: pick uniformly among the placements that do fit.
      const options: { origin: Coord; orientation: Orientation }[] = [];
      for (const origin of allCoords()) {
        for (const orientation of ['horizontal', 'vertical'] as const) {
          if (canPlace(board, spec.kind, origin, orientation).ok) {
            options.push({ origin, orientation });
          }
        }
      }
      const choice = pick(rng, options);
      board = placeShip(board, spec.kind, choice.origin, choice.orientation);
    }
  }
  return board;
}

/**
 * Projects a board to what a given viewer may see. With `revealShips` false
 * (the AI's board as seen by the player) only fired-upon cells are exposed, so
 * unsunk enemy ships stay hidden.
 */
export function renderBoard(board: Board, revealShips: boolean): CellView[][] {
  const sunkKeys = new Set<string>();
  for (const ship of sunkShips(board)) {
    for (const cell of shipCells(ship)) {
      sunkKeys.add(key(cell));
    }
  }
  const shipKeys = occupiedKeys(board);

  return Array.from({ length: BOARD_SIZE }, (_, row) =>
    Array.from({ length: BOARD_SIZE }, (_, col): CellView => {
      const k = key({ row, col });
      const shot = board.shots[k];
      if (shot === 'hit') {
        return sunkKeys.has(k) ? 'sunk' : 'hit';
      }
      if (shot === 'miss') {
        return 'miss';
      }
      return revealShips && shipKeys.has(k) ? 'ship' : 'empty';
    }),
  );
}
