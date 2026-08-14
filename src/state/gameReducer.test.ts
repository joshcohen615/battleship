import { describe, expect, it } from 'vitest';
import { createInitialState, gameReducer, type GameAction, type GameState } from './gameReducer';
import { isFleetComplete, isFleetDestroyed, shipCells } from '../game/board';
import { SHIP_SPECS } from '../game/constants';
import type { Coord } from '../game/types';

function run(state: GameState, ...actions: GameAction[]): GameState {
  return actions.reduce(gameReducer, state);
}

function readyToPlay(seed = 7): GameState {
  return run(createInitialState(seed), { type: 'randomize-player' }, { type: 'start-game' });
}

describe('placement phase', () => {
  it('places the selected ship and advances to the next one', () => {
    const state = run(createInitialState(1), {
      type: 'place-ship',
      origin: { row: 0, col: 0 },
    });
    expect(state.human.ships.map((s) => s.kind)).toEqual(['carrier']);
    expect(state.selected).toBe('battleship');
  });

  it('reports invalid placements without changing the fleet', () => {
    const state = run(createInitialState(1), {
      type: 'place-ship',
      origin: { row: 0, col: 8 },
    });
    expect(state.human.ships).toHaveLength(0);
    expect(state.announcement).toMatch(/hang off the board/);
  });

  it('reports overlaps without changing the fleet', () => {
    const state = run(
      createInitialState(1),
      { type: 'place-ship', origin: { row: 0, col: 0 } },
      { type: 'place-ship', origin: { row: 0, col: 0 } },
    );
    expect(state.human.ships).toHaveLength(1);
    expect(state.announcement).toMatch(/overlap/);
  });

  it('rotates the orientation', () => {
    const rotated = run(createInitialState(1), { type: 'rotate' });
    expect(rotated.orientation).toBe('vertical');
    expect(run(rotated, { type: 'rotate' }).orientation).toBe('horizontal');
  });

  it('randomizes a complete fleet and can clear it', () => {
    const randomized = run(createInitialState(3), { type: 'randomize-player' });
    expect(isFleetComplete(randomized.human)).toBe(true);
    expect(run(randomized, { type: 'clear-placement' }).human.ships).toHaveLength(0);
  });

  it('lets a placed ship be removed and re-placed', () => {
    const state = run(
      createInitialState(1),
      { type: 'place-ship', origin: { row: 0, col: 0 } },
      { type: 'remove-ship', kind: 'carrier' },
    );
    expect(state.human.ships).toHaveLength(0);
    expect(state.selected).toBe('carrier');
  });

  it('refuses to start until the whole fleet is placed', () => {
    const state = run(createInitialState(1), { type: 'place-ship', origin: { row: 0, col: 0 } });
    expect(gameReducer(state, { type: 'start-game' }).phase).toBe('placement');
  });

  it('gives the AI a full random fleet when the game starts', () => {
    const state = readyToPlay();
    expect(state.phase).toBe('playing');
    expect(state.ai.ships).toHaveLength(SHIP_SPECS.length);
    expect(state.turn).toBe('human');
  });

  it('ignores placement actions once the battle has started', () => {
    const playing = readyToPlay();
    expect(gameReducer(playing, { type: 'rotate' })).toBe(playing);
    expect(gameReducer(playing, { type: 'randomize-player' })).toBe(playing);
  });
});

describe('turn taking', () => {
  it('passes the turn to the AI after the player fires, and back again', () => {
    const afterPlayer = run(readyToPlay(), {
      type: 'player-fire',
      coord: { row: 0, col: 0 },
    });
    expect(afterPlayer.turn).toBe('ai');
    expect(afterPlayer.log[0].by).toBe('human');

    const afterAi = gameReducer(afterPlayer, { type: 'ai-fire' });
    expect(afterAi.turn).toBe('human');
    expect(afterAi.log[0].by).toBe('ai');
    expect(Object.keys(afterAi.human.shots)).toHaveLength(1);
  });

  it('explains, and fires nothing, when the player clicks during the AI\u2019s turn', () => {
    const afterPlayer = run(readyToPlay(), {
      type: 'player-fire',
      coord: { row: 0, col: 0 },
    });
    const clickedTooSoon = gameReducer(afterPlayer, {
      type: 'player-fire',
      coord: { row: 5, col: 5 },
    });
    expect(clickedTooSoon.turn).toBe('ai');
    expect(clickedTooSoon.log).toEqual(afterPlayer.log);
    expect(clickedTooSoon.ai.shots).toEqual(afterPlayer.ai.shots);
    expect(clickedTooSoon.announcement).toMatch(/Hold fire/);
  });

  it('ignores an AI shot while it is the player\u2019s turn', () => {
    const playing = readyToPlay();
    expect(gameReducer(playing, { type: 'ai-fire' })).toBe(playing);
  });

  it('does not consume a turn when the player clicks a cell twice', () => {
    const state = readyToPlay();
    const once = run(state, { type: 'player-fire', coord: { row: 0, col: 0 } });
    const backToHuman = gameReducer(once, { type: 'ai-fire' });
    const repeat = gameReducer(backToHuman, { type: 'player-fire', coord: { row: 0, col: 0 } });
    expect(repeat.turn).toBe('human');
    expect(repeat.log).toHaveLength(backToHuman.log.length);
    expect(repeat.announcement).toMatch(/already fired/);
  });
});

describe('winning and losing', () => {
  it('declares the player the winner when the last enemy ship sinks', () => {
    let state = readyToPlay(11);
    const targets: Coord[] = state.ai.ships.flatMap(shipCells);

    for (const coord of targets) {
      state = gameReducer(state, { type: 'player-fire', coord });
      if (state.phase === 'over') break;
      state = gameReducer(state, { type: 'ai-fire' });
      // The AI may win first on an unlucky seed; this seed is chosen so it does not.
      expect(state.winner).not.toBe('ai');
    }

    expect(state.phase).toBe('over');
    expect(state.winner).toBe('human');
    expect(isFleetDestroyed(state.ai)).toBe(true);
    expect(state.announcement).toMatch(/You win/);
  });

  it('declares the AI the winner when it sinks the last player ship', () => {
    let state = readyToPlay(5);
    let guard = 0;
    while (state.phase === 'playing' && guard < 400) {
      guard += 1;
      // The player deliberately wastes every shot on a corner-free column.
      const wasted = Object.keys(state.ai.shots).length;
      const coord = { row: wasted % 10, col: Math.floor(wasted / 10) };
      state = gameReducer(state, { type: 'player-fire', coord });
      if (state.phase !== 'playing') break;
      state = gameReducer(state, { type: 'ai-fire' });
    }
    expect(state.phase).toBe('over');
    expect(state.winner).toBe('ai');
    expect(isFleetDestroyed(state.human)).toBe(true);
  });

  it('accepts no further shots once the game is over', () => {
    let state = readyToPlay(11);
    for (const coord of state.ai.ships.flatMap(shipCells)) {
      if (state.phase !== 'playing') break;
      state = gameReducer(state, { type: 'player-fire', coord });
      if (state.phase === 'playing') state = gameReducer(state, { type: 'ai-fire' });
    }
    expect(state.phase).toBe('over');
    expect(gameReducer(state, { type: 'player-fire', coord: { row: 9, col: 9 } })).toBe(state);
    expect(gameReducer(state, { type: 'ai-fire' })).toBe(state);
  });

  it('restarts back to an empty placement phase', () => {
    const restarted = gameReducer(readyToPlay(), { type: 'restart' });
    expect(restarted.phase).toBe('placement');
    expect(restarted.human.ships).toHaveLength(0);
    expect(restarted.ai.ships).toHaveLength(0);
    expect(restarted.log).toHaveLength(0);
    expect(restarted.winner).toBeNull();
    expect(restarted.aiState.fired).toHaveLength(0);
  });
});

describe('AI memory through the reducer', () => {
  it('never fires at the same cell twice over a whole game', () => {
    let state = readyToPlay(2);
    let guard = 0;
    while (state.phase === 'playing' && guard < 400) {
      guard += 1;
      const fired = Object.keys(state.ai.shots).length;
      state = gameReducer(state, { type: 'player-fire' as const, coord: { row: fired % 10, col: Math.floor(fired / 10) } });
      if (state.phase !== 'playing') break;
      const before = Object.keys(state.human.shots).length;
      state = gameReducer(state, { type: 'ai-fire' });
      expect(Object.keys(state.human.shots).length).toBe(before + 1);
    }
    expect(new Set(state.aiState.fired).size).toBe(state.aiState.fired.length);
  });
});
