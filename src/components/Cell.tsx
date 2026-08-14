import type { CellView, Coord } from '../game/types';

export type PreviewState = 'valid' | 'invalid' | null;

/**
 * Glyphs double up on the colour coding so hits, misses and sunk ships are
 * distinguishable without relying on colour alone.
 */
const GLYPH: Record<CellView, string> = {
  empty: '',
  ship: '',
  miss: '\u2022', // bullet
  hit: '\u2715', // multiplication x
  sunk: '\u2620', // skull and crossbones
};

export type CellProps = {
  coord: Coord;
  view: CellView;
  ariaLabel: string;
  interactive: boolean;
  preview: PreviewState;
  tabIndex: number;
  onActivate: (coord: Coord) => void;
  onFocus?: (coord: Coord) => void;
  onHover?: (coord: Coord | null) => void;
};

export function Cell({
  coord,
  view,
  ariaLabel,
  interactive,
  preview,
  tabIndex,
  onActivate,
  onFocus,
  onHover,
}: CellProps) {
  const classes = [
    'cell',
    `cell--${view}`,
    preview ? `cell--preview-${preview}` : '',
    interactive ? 'cell--interactive' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      role="gridcell"
      className={classes}
      data-cell={`${coord.row},${coord.col}`}
      aria-label={ariaLabel}
      aria-disabled={!interactive}
      tabIndex={tabIndex}
      onClick={() => onActivate(coord)}
      onFocus={() => onFocus?.(coord)}
      onMouseEnter={() => onHover?.(coord)}
      onMouseLeave={() => onHover?.(null)}
    >
      <span aria-hidden="true" className="cell__glyph">
        {GLYPH[view]}
      </span>
    </button>
  );
}
