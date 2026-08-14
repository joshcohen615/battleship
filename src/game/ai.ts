import {
  allCoords,
  isAdjacent,
  key,
  orthogonalNeighbours,
  sameCoord,
} from './board';
import { pick, type Rng } from './rng';
import type { Attack, Coord } from './types';

/**
 * Memory of the AI opponent.
 * - `fired` is every coordinate it has shot at, so a coordinate is never reused.
 * - `queue` holds candidate targets produced by hits (the "target" mode).
 * - `openHits` are hits on ships that are still afloat; they justify the queue.
 */
export type AiState = {
  fired: string[];
  queue: Coord[];
  openHits: Coord[];
};

export function createAiState(): AiState {
  return { fired: [], queue: [], openHits: [] };
}

export function hasFiredAt(state: AiState, coord: Coord): boolean {
  return state.fired.includes(key(coord));
}

/**
 * True when `candidate` continues a line of two or more collinear open hits.
 * Such cells are the most likely to belong to the ship being chased, so they
 * are fired at before plain neighbours of a single hit.
 */
function extendsHitLine(candidate: Coord, openHits: Coord[]): boolean {
  return openHits.some((hit) => {
    if (!isAdjacent(candidate, hit)) return false;
    const next = {
      row: hit.row + (hit.row - candidate.row),
      col: hit.col + (hit.col - candidate.col),
    };
    return openHits.some((other) => sameCoord(other, next));
  });
}

function orderQueue(queue: Coord[], openHits: Coord[]): Coord[] {
  const inline = queue.filter((coord) => extendsHitLine(coord, openHits));
  const rest = queue.filter((coord) => !extendsHitLine(coord, openHits));
  return [...inline, ...rest];
}

/**
 * Chooses the next shot.
 *
 * Target mode: fire at the head of the queue (neighbours of open hits).
 * Hunt mode: fire at a random untried cell on the `(row + col) % 2 === 0`
 * parity mask — every ship is at least two cells long, so that mask cannot miss
 * a ship while halving the number of cells to search. It falls back to any
 * untried cell once the mask is exhausted.
 */
export function nextAiMove(state: AiState, rng: Rng): Coord {
  const target = state.queue.find((coord) => !hasFiredAt(state, coord));
  if (target) {
    return target;
  }

  const untried = allCoords().filter((coord) => !hasFiredAt(state, coord));
  if (untried.length === 0) {
    throw new Error('AI has no cells left to fire at');
  }
  const parity = untried.filter((coord) => (coord.row + coord.col) % 2 === 0);
  return pick(rng, parity.length > 0 ? parity : untried);
}

/**
 * Folds the outcome of an AI shot back into its memory.
 *
 * `sunkCells` must be the cells of the ship destroyed by this shot (when any):
 * only those hits are retired. Queued cells are then kept if they still touch a
 * remaining open hit, so targets created by hits on a *different* adjacent ship
 * survive the sinking instead of being discarded.
 */
export function recordAiResult(
  state: AiState,
  attack: Attack,
  sunkCells: Coord[] = [],
): AiState {
  const fired = state.fired.includes(key(attack.coord))
    ? state.fired
    : [...state.fired, key(attack.coord)];

  const withoutShot = state.queue.filter((coord) => !sameCoord(coord, attack.coord));

  if (attack.result === 'miss') {
    return { ...state, fired, queue: orderQueue(withoutShot, state.openHits) };
  }

  const openHits = [...state.openHits, attack.coord];
  const candidates = orthogonalNeighbours(attack.coord).filter(
    (coord) =>
      !fired.includes(key(coord)) &&
      !withoutShot.some((queued) => sameCoord(queued, coord)),
  );
  let queue = [...withoutShot, ...candidates];
  let remainingHits = openHits;

  if (attack.sunk) {
    remainingHits = openHits.filter(
      (hit) => !sunkCells.some((cell) => sameCoord(cell, hit)),
    );
    queue = queue.filter((coord) =>
      remainingHits.some((hit) => isAdjacent(hit, coord)),
    );
  }

  return {
    fired,
    openHits: remainingHits,
    queue: orderQueue(
      queue.filter((coord) => !fired.includes(key(coord))),
      remainingHits,
    ),
  };
}
