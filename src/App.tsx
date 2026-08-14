import { useCallback, useEffect, useState } from 'react';
import { BattleLog } from './components/BattleLog';
import { Board } from './components/Board';
import { FleetStatus } from './components/FleetStatus';
import { PlacementPanel } from './components/PlacementPanel';
import { StatusBar } from './components/StatusBar';
import { canPlace, coordLabel, isFleetComplete, renderBoard, shipAt, spanCells } from './game/board';
import { SHIP_SPEC_BY_KIND } from './game/constants';
import type { CellView, Coord } from './game/types';
import { useGame } from './state/useGame';
import './styles/app.css';

const LEGEND: { view: CellView; glyph: string; text: string }[] = [
  { view: 'ship', glyph: '\u25A0', text: 'Your ship' },
  { view: 'miss', glyph: '\u2022', text: 'Miss' },
  { view: 'hit', glyph: '\u2715', text: 'Hit' },
  { view: 'sunk', glyph: '\u2620', text: 'Sunk ship' },
];

export default function App() {
  const { state, dispatch } = useGame();
  const [hover, setHover] = useState<Coord | null>(null);

  const placing = state.phase === 'placement';
  const playing = state.phase === 'playing';
  const playerTurn = playing && state.turn === 'human';

  // A restart leaves the pointer where it was without firing a new hover event,
  // so drop the preview explicitly instead of stranding it on the fresh board.
  const restart = useCallback(() => {
    setHover(null);
    dispatch({ type: 'restart' });
  }, [dispatch]);

  // Rotate with the R key while placing, mirroring the Rotate button.
  useEffect(() => {
    if (!placing) return;
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return;
      if (event.key === 'r' || event.key === 'R') {
        dispatch({ type: 'rotate' });
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [placing, dispatch]);

  const previewCells =
    placing && state.selected && hover
      ? spanCells(hover, SHIP_SPEC_BY_KIND[state.selected].length, state.orientation)
      : [];
  const previewValid =
    placing && state.selected && hover
      ? canPlace(state.human, state.selected, hover, state.orientation).ok
      : true;

  const ownLabel = useCallback(
    (coord: Coord, view: CellView) => {
      const label = coordLabel(coord);
      const ship = shipAt(state.human, coord);
      const name = ship ? SHIP_SPEC_BY_KIND[ship.kind].name : null;
      switch (view) {
        case 'sunk':
          return `${label}, your ${name} \u2014 sunk`;
        case 'hit':
          return `${label}, hit on your ${name}`;
        case 'miss':
          return `${label}, the AI missed here`;
        case 'ship':
          return `${label}, your ${name}`;
        default:
          return placing
            ? `${label}, empty water \u2014 place ${
                state.selected ? SHIP_SPEC_BY_KIND[state.selected].name : 'ship'
              } here`
            : `${label}, empty water`;
      }
    },
    [state.human, state.selected, placing],
  );

  const enemyLabel = useCallback(
    (coord: Coord, view: CellView) => {
      const label = coordLabel(coord);
      switch (view) {
        case 'sunk': {
          const ship = shipAt(state.ai, coord);
          const name = ship ? SHIP_SPEC_BY_KIND[ship.kind].name : 'ship';
          return `${label}, sunk enemy ${name}`;
        }
        case 'hit':
          return `${label}, hit`;
        case 'miss':
          return `${label}, miss`;
        default:
          return playerTurn
            ? `${label}, not fired at yet \u2014 fire here`
            : `${label}, not fired at yet`;
      }
    },
    [state.ai, playerTurn],
  );

  return (
    <div className="app">
      <header className="app__header">
        <h1 className="app__title">
          Battleship <span className="app__title-vs">vs</span> AI
        </h1>
        <div className="app__header-actions">
          {state.phase !== 'placement' && (
            <button
              type="button"
              className="btn"
              onClick={restart}
            >
              Restart game
            </button>
          )}
        </div>
      </header>

      <StatusBar
        phase={state.phase}
        turn={state.turn}
        winner={state.winner}
        announcement={state.announcement}
      />

      {state.phase === 'over' && (
        <div
          className={`banner banner--${state.winner === 'human' ? 'win' : 'lose'}`}
          role="alert"
        >
          <p className="banner__text">
            {state.winner === 'human'
              ? 'Victory! You sank the entire enemy fleet.'
              : 'Defeat. The AI sank your entire fleet.'}
          </p>
          <button
            type="button"
            className="btn btn--primary"
            onClick={restart}
          >
            Play again
          </button>
        </div>
      )}

      <main className="app__main">
        <section className="board-card" aria-labelledby="own-board-heading">
          <h2 id="own-board-heading" className="board-card__title">
            Your waters
          </h2>
          <Board
            title="Your waters"
            view={renderBoard(state.human, true)}
            interactive={placing}
            cellLabel={ownLabel}
            onActivate={(coord) => placing && dispatch({ type: 'place-ship', origin: coord })}
            onHover={setHover}
            previewCells={previewCells}
            previewValid={previewValid}
          />
          <FleetStatus title="Your fleet" board={state.human} revealAfloat />
        </section>

        <section className="board-card" aria-labelledby="enemy-board-heading">
          <h2 id="enemy-board-heading" className="board-card__title">
            Enemy waters
          </h2>
          <Board
            title="Enemy waters"
            view={renderBoard(state.ai, false)}
            interactive={playerTurn}
            cellLabel={enemyLabel}
            onActivate={(coord) => playing && dispatch({ type: 'player-fire', coord })}
          />
          <FleetStatus title="Enemy fleet" board={state.ai} revealAfloat={false} />
        </section>

        <aside className="app__side">
          {placing ? (
            <PlacementPanel
              board={state.human}
              selected={state.selected}
              orientation={state.orientation}
              canStart={isFleetComplete(state.human)}
              onSelect={(kind) => dispatch({ type: 'select-ship', kind })}
              onRemove={(kind) => dispatch({ type: 'remove-ship', kind })}
              onRotate={() => dispatch({ type: 'rotate' })}
              onRandomize={() => dispatch({ type: 'randomize-player' })}
              onClear={() => dispatch({ type: 'clear-placement' })}
              onStart={() => dispatch({ type: 'start-game' })}
            />
          ) : (
            <BattleLog entries={state.log} />
          )}

          <section className="legend" aria-label="Board legend">
            <h3 className="fleet__title">Legend</h3>
            <ul className="legend__list">
              {LEGEND.map((item) => (
                <li key={item.view} className="legend__item">
                  <span className={`cell cell--${item.view} legend__swatch`} aria-hidden="true">
                    <span className="cell__glyph">{item.glyph}</span>
                  </span>
                  {item.text}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </main>

      <footer className="app__footer">
        <p>
          Keyboard: <kbd>Tab</kbd> to a board, arrow keys to move, <kbd>Enter</kbd> to
          place or fire, <kbd>R</kbd> to rotate while placing.
        </p>
      </footer>
    </div>
  );
}
