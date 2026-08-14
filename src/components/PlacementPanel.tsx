import { SHIP_SPECS } from '../game/constants';
import type { Board, Orientation, ShipKind } from '../game/types';

export type PlacementPanelProps = {
  board: Board;
  selected: ShipKind | null;
  orientation: Orientation;
  canStart: boolean;
  onSelect: (kind: ShipKind) => void;
  onRemove: (kind: ShipKind) => void;
  onRotate: () => void;
  onRandomize: () => void;
  onClear: () => void;
  onStart: () => void;
};

export function PlacementPanel({
  board,
  selected,
  orientation,
  canStart,
  onSelect,
  onRemove,
  onRotate,
  onRandomize,
  onClear,
  onStart,
}: PlacementPanelProps) {
  const placed = new Set(board.ships.map((ship) => ship.kind));

  return (
    <section className="panel" aria-labelledby="placement-heading">
      <h2 id="placement-heading" className="panel__title">
        Place your fleet
      </h2>
      <p className="panel__hint">
        Pick a ship, then choose the cell for its top or left end. Press{' '}
        <kbd>R</kbd> or the Rotate button to switch direction.
      </p>

      <ul className="ship-list">
        {SHIP_SPECS.map((spec) => {
          const isPlaced = placed.has(spec.kind);
          const isSelected = selected === spec.kind;
          return (
            <li key={spec.kind}>
              <button
                type="button"
                className={`ship-button${isSelected ? ' ship-button--selected' : ''}${
                  isPlaced ? ' ship-button--placed' : ''
                }`}
                aria-pressed={isSelected}
                onClick={() => (isPlaced ? onRemove(spec.kind) : onSelect(spec.kind))}
              >
                <span className="ship-button__name">{spec.name}</span>
                <span className="ship-button__cells" aria-hidden="true">
                  {'\u25A0'.repeat(spec.length)}
                </span>
                <span className="ship-button__meta">
                  {spec.length} cells &middot; {isPlaced ? 'placed \u2713' : 'not placed'}
                </span>
                <span className="visually-hidden">
                  {isPlaced
                    ? `${spec.name} is placed. Activate to pick it up again.`
                    : `Select the ${spec.name}, ${spec.length} cells long.`}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="panel__actions">
        <button type="button" className="btn" onClick={onRotate}>
          Rotate ({orientation})
        </button>
        <button type="button" className="btn" onClick={onRandomize}>
          Randomize
        </button>
        <button type="button" className="btn" onClick={onClear}>
          Clear
        </button>
        <button
          type="button"
          className="btn btn--primary"
          onClick={onStart}
          disabled={!canStart}
        >
          Start game
        </button>
      </div>
      {!canStart && (
        <p className="panel__hint" role="note">
          {SHIP_SPECS.length - placed.size} ship
          {SHIP_SPECS.length - placed.size === 1 ? '' : 's'} still to place.
        </p>
      )}
    </section>
  );
}
