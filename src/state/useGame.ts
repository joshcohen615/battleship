import { useEffect, useReducer } from 'react';
import { createInitialState, gameReducer, type GameAction, type GameState } from './gameReducer';

export const AI_TURN_DELAY_MS = 650;

/**
 * Binds the pure reducer to React and schedules the AI's shot whenever the turn
 * passes to it, so the UI itself never decides game rules.
 */
export function useGame(seed?: number): {
  state: GameState;
  dispatch: React.Dispatch<GameAction>;
} {
  const [state, dispatch] = useReducer(gameReducer, seed, createInitialState);

  useEffect(() => {
    if (state.phase !== 'playing' || state.turn !== 'ai') return;
    const timer = window.setTimeout(() => dispatch({ type: 'ai-fire' }), AI_TURN_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [state.phase, state.turn, state.log.length]);

  return { state, dispatch };
}
