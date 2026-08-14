import { isSunk } from '../game/board';
import { SHIP_SPECS } from '../game/constants';
import type { Board } from '../game/types';

export type FleetStatusProps = {
  title: string;
  board: Board;
  /** When false, only sunk ships are reported (the enemy fleet). */
  revealAfloat: boolean;
};

export function FleetStatus({ title, board, revealAfloat }: FleetStatusProps) {
  return (
    <section className="fleet" aria-label={title}>
      <h3 className="fleet__title">{title}</h3>
      <ul className="fleet__list">
        {SHIP_SPECS.map((spec) => {
          const ship = board.ships.find((candidate) => candidate.kind === spec.kind);
          const sunk = ship ? isSunk(ship) : false;
          const hits = ship ? ship.hits.length : 0;
          return (
            <li
              key={spec.kind}
              className={`fleet__item${sunk ? ' fleet__item--sunk' : ''}`}
            >
              <span className="fleet__name">{spec.name}</span>
              <span className="fleet__state">
                {sunk ? (
                  <>
                    <span aria-hidden="true">{'\u2620 '}</span>Sunk
                  </>
                ) : !revealAfloat ? (
                  'Unknown'
                ) : ship ? (
                  `${spec.length - hits}/${spec.length} afloat`
                ) : (
                  'Not placed'
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
