import { useEffect, useRef, useState } from 'react';
import { coordLabel, sameCoord } from '../game/board';
import { BOARD_SIZE, COLUMN_LABELS, ROW_LABELS } from '../game/constants';
import type { CellView, Coord } from '../game/types';
import { Cell } from './Cell';

export type BoardProps = {
  /** Accessible name of the grid, e.g. "Your waters". */
  title: string;
  view: CellView[][];
  /** Whether cells may be activated at all (drives cursor + aria-disabled). */
  interactive: boolean;
  cellLabel: (coord: Coord, view: CellView) => string;
  onActivate: (coord: Coord) => void;
  onHover?: (coord: Coord | null) => void;
  previewCells?: Coord[];
  previewValid?: boolean;
};

const CLAMP = (value: number) => Math.max(0, Math.min(BOARD_SIZE - 1, value));

/**
 * 10x10 grid of cells. Keyboard users get a single tab stop and move the focus
 * cursor with the arrow keys (roving tabindex), rather than tabbing 100 times.
 */
export function Board({
  title,
  view,
  interactive,
  cellLabel,
  onActivate,
  onHover,
  previewCells = [],
  previewValid = true,
}: BoardProps) {
  const [cursor, setCursor] = useState<Coord>({ row: 0, col: 0 });
  const gridRef = useRef<HTMLDivElement>(null);
  const shouldFocus = useRef(false);

  useEffect(() => {
    if (!shouldFocus.current) return;
    shouldFocus.current = false;
    gridRef.current
      ?.querySelector<HTMLButtonElement>(`[data-cell="${cursor.row},${cursor.col}"]`)
      ?.focus();
  }, [cursor]);

  function moveCursor(row: number, col: number) {
    shouldFocus.current = true;
    setCursor({ row: CLAMP(row), col: CLAMP(col) });
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const { row, col } = cursor;
    switch (event.key) {
      case 'ArrowUp':
        moveCursor(row - 1, col);
        break;
      case 'ArrowDown':
        moveCursor(row + 1, col);
        break;
      case 'ArrowLeft':
        moveCursor(row, col - 1);
        break;
      case 'ArrowRight':
        moveCursor(row, col + 1);
        break;
      case 'Home':
        moveCursor(row, 0);
        break;
      case 'End':
        moveCursor(row, BOARD_SIZE - 1);
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  return (
    <div className="board">
      <div className="board__grid-wrap">
        <div className="board__corner" aria-hidden="true" />
        <div className="board__columns" aria-hidden="true">
          {COLUMN_LABELS.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
        <div className="board__rows" aria-hidden="true">
          {ROW_LABELS.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
        <div
          ref={gridRef}
          role="grid"
          aria-label={title}
          className="board__grid"
          onKeyDown={handleKeyDown}
          onMouseLeave={() => onHover?.(null)}
        >
          {view.map((cells, row) => (
            <div role="row" className="board__row" key={row}>
              {cells.map((cellView, col) => {
                const coord = { row, col };
                const previewed = previewCells.some((cell) => sameCoord(cell, coord));
                return (
                  <Cell
                    key={coordLabel(coord)}
                    coord={coord}
                    view={cellView}
                    ariaLabel={cellLabel(coord, cellView)}
                    interactive={interactive}
                    preview={previewed ? (previewValid ? 'valid' : 'invalid') : null}
                    tabIndex={sameCoord(cursor, coord) ? 0 : -1}
                    onActivate={onActivate}
                    onFocus={(focused) => {
                      setCursor(focused);
                      onHover?.(focused);
                    }}
                    onHover={onHover}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
