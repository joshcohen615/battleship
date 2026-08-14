import { createAiState, nextAiMove, recordAiResult, type AiState } from '../game/ai';
import { applyAttack, canAttack } from '../game/attack';
import {
  canPlace,
  coordLabel,
  createEmptyBoard,
  isFleetComplete,
  isFleetDestroyed,
  placeShip,
  randomBoard,
  removeShip,
  shipCells,
  shipAt,
} from '../game/board';
import { SHIP_SPEC_BY_KIND } from '../game/constants';
import { createRng, randomSeed } from '../game/rng';
import type {
  Board,
  Coord,
  LogEntry,
  Orientation,
  Phase,
  Player,
  ShipKind,
} from '../game/types';

export type GameState = {
  phase: Phase;
  turn: Player;
  /** The player's fleet; the AI fires at this board. */
  human: Board;
  /** The AI's fleet; the player fires at this board. */
  ai: Board;
  /** Ship the player is currently placing, and the orientation used for it. */
  selected: ShipKind | null;
  orientation: Orientation;
  aiState: AiState;
  log: LogEntry[];
  winner: Player | null;
  /** Latest user-facing announcement, mirrored into an aria-live region. */
  announcement: string;
  /** Numeric PRNG state, threaded through so the reducer stays pure. */
  rngSeed: number;
};

export type GameAction =
  | { type: 'select-ship'; kind: ShipKind }
  | { type: 'rotate' }
  | { type: 'set-orientation'; orientation: Orientation }
  | { type: 'place-ship'; origin: Coord }
  | { type: 'remove-ship'; kind: ShipKind }
  | { type: 'randomize-player' }
  | { type: 'clear-placement' }
  | { type: 'start-game' }
  | { type: 'player-fire'; coord: Coord }
  | { type: 'ai-fire' }
  | { type: 'restart' };

const PLACEMENT_HINT = 'Select a ship, then click a cell to place it.';

function firstUnplaced(board: Board): ShipKind | null {
  const placed = new Set(board.ships.map((ship) => ship.kind));
  const next = Object.values(SHIP_SPEC_BY_KIND).find((spec) => !placed.has(spec.kind));
  return next ? next.kind : null;
}

export function createInitialState(seed: number = randomSeed()): GameState {
  return {
    phase: 'placement',
    turn: 'human',
    human: createEmptyBoard(),
    ai: createEmptyBoard(),
    selected: 'carrier',
    orientation: 'horizontal',
    aiState: createAiState(),
    log: [],
    winner: null,
    announcement: PLACEMENT_HINT,
    rngSeed: seed,
  };
}

function describe(entry: LogEntry): string {
  const who = entry.by === 'human' ? 'You' : 'The AI';
  const target = coordLabel(entry.coord);
  if (entry.sunk) {
    const name = SHIP_SPEC_BY_KIND[entry.sunk].name;
    return entry.by === 'human'
      ? `You sank the enemy ${name} at ${target}!`
      : `The AI sank your ${name} at ${target}!`;
  }
  if (entry.result === 'hit') {
    return `${who} hit a ship at ${target}.`;
  }
  return `${who} missed at ${target}.`;
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'select-ship': {
      if (state.phase !== 'placement') return state;
      return {
        ...state,
        selected: action.kind,
        announcement: `${SHIP_SPEC_BY_KIND[action.kind].name} selected (${
          SHIP_SPEC_BY_KIND[action.kind].length
        } cells), ${state.orientation}.`,
      };
    }

    case 'rotate':
    case 'set-orientation': {
      if (state.phase !== 'placement') return state;
      const orientation =
        action.type === 'set-orientation'
          ? action.orientation
          : state.orientation === 'horizontal'
            ? 'vertical'
            : 'horizontal';
      return { ...state, orientation, announcement: `Orientation: ${orientation}.` };
    }

    case 'place-ship': {
      if (state.phase !== 'placement' || !state.selected) return state;
      const kind = state.selected;
      const check = canPlace(state.human, kind, action.origin, state.orientation);
      if (!check.ok) {
        const reason =
          check.reason === 'out-of-bounds'
            ? 'it would hang off the board'
            : check.reason === 'overlap'
              ? 'it would overlap another ship'
              : 'that ship is already placed';
        return {
          ...state,
          announcement: `Cannot place ${SHIP_SPEC_BY_KIND[kind].name} at ${coordLabel(
            action.origin,
          )}: ${reason}.`,
        };
      }
      const human = placeShip(state.human, kind, action.origin, state.orientation);
      const next = firstUnplaced(human);
      return {
        ...state,
        human,
        selected: next,
        announcement: next
          ? `${SHIP_SPEC_BY_KIND[kind].name} placed at ${coordLabel(
              action.origin,
            )}. Next: ${SHIP_SPEC_BY_KIND[next].name}.`
          : 'All ships placed. Press Start game.',
      };
    }

    case 'remove-ship': {
      if (state.phase !== 'placement') return state;
      if (!state.human.ships.some((ship) => ship.kind === action.kind)) return state;
      return {
        ...state,
        human: removeShip(state.human, action.kind),
        selected: action.kind,
        announcement: `${SHIP_SPEC_BY_KIND[action.kind].name} removed.`,
      };
    }

    case 'randomize-player': {
      if (state.phase !== 'placement') return state;
      const rng = createRng(state.rngSeed);
      const human = randomBoard(rng);
      return {
        ...state,
        human,
        selected: null,
        rngSeed: rng.seed,
        announcement: 'Your fleet was placed at random. Press Start game.',
      };
    }

    case 'clear-placement': {
      if (state.phase !== 'placement') return state;
      return {
        ...state,
        human: createEmptyBoard(),
        selected: 'carrier',
        announcement: PLACEMENT_HINT,
      };
    }

    case 'start-game': {
      if (state.phase !== 'placement' || !isFleetComplete(state.human)) return state;
      const rng = createRng(state.rngSeed);
      return {
        ...state,
        phase: 'playing',
        turn: 'human',
        ai: randomBoard(rng),
        rngSeed: rng.seed,
        selected: null,
        announcement: 'Battle started. Your turn: fire at the enemy waters.',
      };
    }

    case 'player-fire': {
      if (state.phase !== 'playing') return state;
      if (state.turn !== 'human') {
        return { ...state, announcement: 'Hold fire — the AI is still taking its turn.' };
      }
      if (!canAttack(state.ai, action.coord)) {
        return {
          ...state,
          announcement: `You already fired at ${coordLabel(action.coord)}.`,
        };
      }
      const { board, attack } = applyAttack(state.ai, action.coord);
      const entry: LogEntry = { ...attack, by: 'human' };
      const won = isFleetDestroyed(board);
      return {
        ...state,
        ai: board,
        log: [entry, ...state.log],
        phase: won ? 'over' : 'playing',
        winner: won ? 'human' : null,
        turn: won ? 'human' : 'ai',
        announcement: won
          ? 'You sank the entire enemy fleet. You win!'
          : `${describe(entry)} The AI is taking aim.`,
      };
    }

    case 'ai-fire': {
      if (state.phase !== 'playing' || state.turn !== 'ai') return state;
      const rng = createRng(state.rngSeed);
      const coord = nextAiMove(state.aiState, rng);
      const { board, attack } = applyAttack(state.human, coord);
      const sunkShip = attack.sunk ? shipAt(board, coord) : null;
      const aiState = recordAiResult(
        state.aiState,
        attack,
        sunkShip ? shipCells(sunkShip) : [],
      );
      const entry: LogEntry = { ...attack, by: 'ai' };
      const lost = isFleetDestroyed(board);
      return {
        ...state,
        human: board,
        aiState,
        rngSeed: rng.seed,
        log: [entry, ...state.log],
        phase: lost ? 'over' : 'playing',
        winner: lost ? 'ai' : null,
        turn: lost ? 'ai' : 'human',
        announcement: lost
          ? 'The AI sank your entire fleet. You lose.'
          : `${describe(entry)} Your turn.`,
      };
    }

    case 'restart':
      return createInitialState(state.rngSeed);

    default:
      return state;
  }
}
