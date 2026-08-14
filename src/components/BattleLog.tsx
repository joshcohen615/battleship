import { coordLabel } from '../game/board';
import { SHIP_SPEC_BY_KIND } from '../game/constants';
import type { LogEntry } from '../game/types';

export type BattleLogProps = {
  entries: LogEntry[];
  limit?: number;
};

function describe(entry: LogEntry): string {
  const who = entry.by === 'human' ? 'You' : 'AI';
  const target = coordLabel(entry.coord);
  if (entry.sunk) {
    return `${who}: ${target} \u2014 sank the ${SHIP_SPEC_BY_KIND[entry.sunk].name}`;
  }
  return `${who}: ${target} \u2014 ${entry.result}`;
}

export function BattleLog({ entries, limit = 8 }: BattleLogProps) {
  if (entries.length === 0) return null;
  return (
    <section className="log" aria-label="Battle log">
      <h3 className="fleet__title">Battle log</h3>
      <ol className="log__list">
        {entries.slice(0, limit).map((entry, index) => (
          <li
            key={`${entry.by}-${entry.coord.row}-${entry.coord.col}-${index}`}
            className={`log__item log__item--${entry.sunk ? 'sunk' : entry.result}`}
          >
            {describe(entry)}
          </li>
        ))}
      </ol>
    </section>
  );
}
