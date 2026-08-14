import type { Phase, Player } from '../game/types';

export type StatusBarProps = {
  phase: Phase;
  turn: Player;
  winner: Player | null;
  announcement: string;
};

function turnLabel(phase: Phase, turn: Player, winner: Player | null): string {
  if (phase === 'placement') return 'Placing ships';
  if (phase === 'over') return winner === 'human' ? 'You won' : 'AI won';
  return turn === 'human' ? 'Your turn' : "AI's turn";
}

export function StatusBar({ phase, turn, winner, announcement }: StatusBarProps) {
  return (
    <div className="status">
      <p className="status__turn">
        <span className="status__label">Status</span>
        <strong
          className={`status__value status__value--${
            phase === 'over' ? 'over' : turn
          }`}
        >
          {turnLabel(phase, turn, winner)}
        </strong>
      </p>
      {/* Every rule change is narrated here for screen readers. */}
      <p className="status__message" role="status" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}
